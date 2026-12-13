/* ============================================================
   白鹭洲 · 前台数据层
   渐进增强：页面里原有的静态内容是兜底，这里取到数据后替换掉。
   没配置后端、网络失败、表为空 —— 任何一步出问题都保持页面可用。

   社区这一页例外：它不再用写死的假帖子兜底，
   数据空就老实显示空状态，让人去发第一条。
   ============================================================ */
(() => {
  'use strict';

  // 给遮罩保险丝一个「数据层确实跑起来了」的信号：
  // 脚本加载失败时，app.js 才知道该兜底揭幕，而不是一直等。
  window.__bzDataStarted = true;

  const cfg = window.BAILUZHOU_BACKEND || {};
  const md = window.BZmd || {
    html: (s) => String(s == null ? '' : s),
    plain: (s) => String(s == null ? '' : s),
    esc: (s) => String(s == null ? '' : s),
  };

  if (!cfg.url || !cfg.anonKey) {
    document.documentElement.classList.add('cms-ready');
    return;
  }
  if (!window.fetch) {
    document.documentElement.classList.add('cms-ready');
    return;
  }

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const copyLayer = window.BZCopy || null;
  const esc = (copyLayer && copyLayer.esc) || ((v) => String(v == null ? '' : v)
    .replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const reveal = (copyLayer && copyLayer.reveal)
    || ((root) => root.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in')));
  const COPY = (copyLayer && copyLayer.COPY) || {};
  const copyGet = (copyLayer && copyLayer.get) || (() => undefined);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const LABEL_KIND = { notice: '公告', retro: '复盘', method: '方法', note: '随笔' };
  const LABEL_WORK = { build: '建筑', land: '景观', event: '活动' };

  /* ---------- 社区页真实统计 ----------
     优先问数据库要（community_stats，一次请求拿全部数字）；
     还没跑 phase5.sql 的话退回老办法：分别数。
     拿不到就保持「—」，不显示编造的数字。 */

  const statFrames = new WeakMap();
  const animateStat = (el, to) => {
    const target = Number(to);
    if (!Number.isFinite(target)) { el.textContent = String(to); return; }
    if (reduceMotion || target === Number(el.textContent)) {
      el.textContent = String(target);
      return;
    }
    const from = Number.isFinite(Number(el.textContent)) ? Number(el.textContent) : 0;
    cancelAnimationFrame(statFrames.get(el));
    const t0 = performance.now();
    const dur = 420;
    const step = (now) => {
      const p = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(from + (target - from) * eased));
      if (p < 1) statFrames.set(el, requestAnimationFrame(step));
    };
    statFrames.set(el, requestAnimationFrame(step));
  };

  const setStat = (name, value) => {
    document.querySelectorAll(`[data-stat="${name}"]`).forEach((el) => {
      animateStat(el, value);
    });
  };

  async function applyStats() {
    if (!document.querySelector('[data-stat]')) return;

    // 1) 一把梭
    try {
      const res = await fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/rpc/community_stats', {
        method: 'POST',
        headers: {
          apikey: cfg.anonKey,
          Authorization: 'Bearer ' + cfg.anonKey,
          'Content-Type': 'application/json',
        },
        body: '{}',
      });
      if (res.ok) {
        const s = await res.json();
        ['posts', 'today', 'yesterday', 'people', 'members', 'articles'].forEach((k) => {
          if (typeof s[k] === 'number') setStat(k, s[k]);
        });
        return;
      }
    } catch (e) { /* 没这个函数就往下走 */ }

    // 2) 兜底：老办法，分头数
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const yesterdayStart = dayStart.getTime() - 86400000;
    const ts = (iso) => (iso ? new Date(iso).getTime() : 0);

    const people = new Set();
    try {
      const rows = await api('posts', 'select=created_at,author_id&status=eq.published');
      setStat('posts', rows.length);
      setStat('today', rows.filter((r) => ts(r.created_at) >= dayStart.getTime()).length);
      setStat('yesterday', rows.filter((r) => {
        const t = ts(r.created_at);
        return t >= yesterdayStart && t < dayStart.getTime();
      }).length);
      rows.forEach((r) => { if (r.author_id) people.add(r.author_id); });
    } catch (e) { /* 保持 — */ }

    try {
      const n = await countRows('articles', 'select=id&status=eq.published');
      if (n != null) setStat('articles', n);
    } catch (e) { /* 保持 — */ }

    try {
      const comments = await api('comments', 'select=user_id&user_id=not.is.null');
      comments.forEach((c) => people.add(c.user_id));
      setStat('people', people.size);
    } catch (e) { /* 保持 — */ }

    try {
      const n = await countRows('members', 'select=id&status=eq.published');
      if (n != null) setStat('members', n);
    } catch (e) { /* 保持 — */ }
  }

  const ago = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const diff = Date.now() - d.getTime();
    const h = Math.floor(diff / 3600000);
    if (h < 1) return '刚刚';
    if (h < 24) return h + ' 小时前';
    const days = Math.floor(h / 24);
    if (days === 1) return '昨天';
    if (days < 30) return days + ' 天前';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') +
      '.' + String(d.getDate()).padStart(2, '0');
  };

  const day = (v) => (v ? String(v).slice(0, 10).replace(/-/g, '.') : '');

  const ICON = {
    heart:
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 20s-7-4.4-7-9a4 4 0 017-2.6A4 4 0 0119 11c0 4.6-7 9-7 9z" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chat:
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 12a7 7 0 01-7 7H8l-4 3v-8a7 7 0 017-7h2a7 7 0 017 7z" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    eye:
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z" stroke-linecap="round"/><circle cx="12" cy="12" r="2.6"/></svg>',
    share:
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.3M8.2 13.2l7.6 4.3" stroke-linecap="round"/></svg>',
    go:
      '<svg class="go" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  };

  /* ---------- 轻量 REST 读取（不引 CDN SDK，省 100KB） ---------- */

  /* 公开读接口做一层本地缓存：先用上次的数据亮页面，后台再悄悄刷新。
     只缓存已发布的公开列表，带用户条件的查询一律不走缓存。 */
  const CACHE_TTL = 5 * 60 * 1000;
  const CACHE_TABLES = {
    settings: 1, members: 1, works: 1, events: 1, history_items: 1,
    machines: 1, election_seats: 1, articles: 1, posts: 1, public_profiles: 1,
  };
  const cacheable = (table, query) => {
    if (!CACHE_TABLES[table]) return false;
    if (/user_id=|author_id=eq\.|status=eq\.(pending|draft|review)/.test(query)) return false;
    if ((table === 'posts' || table === 'articles') && query.indexOf('status=eq.published') < 0) return false;
    return true;
  };
  const cacheKey = (table, query) => 'bz:data:' + table + '?' + query;
  const readCache = (key) => {
    try {
      const raw = localStorage.getItem(key);
      if (!raw) return null;
      const box = JSON.parse(raw);
      if (!box || typeof box.t !== 'number' || !('d' in box)) return null;
      return { data: box.d, fresh: Date.now() - box.t < CACHE_TTL };
    } catch (e) {
      return null;
    }
  };
  const writeCache = (key, data) => {
    try {
      localStorage.setItem(key, JSON.stringify({ t: Date.now(), d: data }));
    } catch (e) {
      /* 容量满了就放弃缓存，不影响正常渲染 */
    }
  };

  const api = async (table, query) => {
    const url = cfg.url.replace(/\/$/, '') + '/rest/v1/' + table + '?' + query;
    const key = cacheable(table, query) ? cacheKey(table, query) : '';
    const hit = key ? readCache(key) : null;

    if (hit && hit.fresh) {
      fetch(url, {
        headers: { apikey: cfg.anonKey, Accept: 'application/json' },
        priority: 'low',
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => { if (data) writeCache(key, data); })
        .catch(() => {});
      return hit.data;
    }

    try {
      const res = await fetch(url, {
        headers: { apikey: cfg.anonKey, Accept: 'application/json' },
      });
      if (!res.ok) throw new Error(table + ' ' + res.status);
      const data = await res.json();
      if (key) writeCache(key, data);
      return data;
    } catch (err) {
      if (hit) return hit.data;
      throw err;
    }
  };

  /* 只问「有多少条」：HEAD + count=exact，不下载任何行 */
  const countRows = async (table, query) => {
    const res = await fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/' + table + '?' + query, {
      method: 'HEAD',
      headers: { apikey: cfg.anonKey, Prefer: 'count=exact' },
    });
    if (!res.ok) return null;
    const range = res.headers.get('content-range') || '';
    const total = parseInt(range.split('/')[1], 10);
    return Number.isFinite(total) ? total : null;
  };

  /* 调 RPC：登录了就带上会话，匿名就用 anon key。
     phase9 的函数没建时直接抛错，调用方各自静默降级。 */
  const rpc = async (fn, args) => {
    let st = null;
    if (window.BZAuth) {
      try { st = await window.BZAuth.ready; } catch (e) { st = null; }
    }
    if (st && st.session && st.client) {
      const { data, error } = await st.client.rpc(fn, args || {});
      if (error) throw error;
      return data;
    }
    const res = await fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: 'Bearer ' + cfg.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args || {}),
    });
    if (!res.ok) throw new Error(fn + ' ' + res.status);
    return res.json();
  };

  /* ---------- 列表分页 ----------
     首屏只取一页，剩下的点「再加载」再取，别一次把库拉空。 */

  const PAGE_SIZE = 10;
  const POST_Q = 'select=*&status=eq.published&order=pinned.desc,created_at.desc';
  // 树洞单开一条查询：主动态里不混匿名帖，两边各看各的。
  // is_anonymous 是 phase18 才有的列，没跑迁移时请求会 400，调用处会降级。
  const FEED_Q = POST_Q + '&is_anonymous=eq.false';
  const TREE_Q = 'select=*&status=eq.published&is_anonymous=eq.true&order=created_at.desc';
  const ARTICLE_Q = 'select=*&status=eq.published&order=pinned.desc,published_on.desc';

  function cleanMore(kind) {
    document.querySelectorAll('[data-more="' + kind + '"]').forEach((b) => b.remove());
  }

  function mountMore(list, kind, offset) {
    cleanMore(kind);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'feed-more';
    btn.dataset.more = kind;
    btn.dataset.offset = String(offset);
    btn.textContent = '再加载 ' + PAGE_SIZE + ' 条';
    list.insertAdjacentElement('afterend', btn);
  }

  async function loadMore(kind, btn) {
    const list = document.querySelector(kind === 'posts' ? '#feedList' : '#postList');
    if (!list) return;
    const offset = Number(btn.dataset.offset) || 0;
    btn.disabled = true;
    btn.textContent = '读取中…';
    const isPosts = kind === 'posts';
    try {
      const rows = await api(
        isPosts ? 'posts' : 'articles',
        (isPosts ? POST_Q : ARTICLE_Q) + '&limit=' + PAGE_SIZE + '&offset=' + offset
      );
      if (rows.length) {
        list.insertAdjacentHTML('beforeend', rows.map((r) => (isPosts ? postCard(r) : articleRow(r))).join(''));
        reveal(list);
        if (isPosts) syncLikes();
      }
      if (rows.length < PAGE_SIZE) {
        btn.remove();
      } else {
        btn.dataset.offset = String(offset + rows.length);
        btn.disabled = false;
        btn.textContent = '再加载 ' + PAGE_SIZE + ' 条';
      }
    } catch (e) {
      btn.disabled = false;
      btn.textContent = '读取失败，点这里重试';
    }
  }

  document.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-more]');
    if (!btn) return;
    loadMore(btn.dataset.more, btn);
  });

  /* ---------- 用户资料（昵称 / 头像） ----------
     profiles 只有本人能读，社区里要显示别人的头像，
     所以走 public_profiles 这个只含三个字段的视图。
     视图还没建的时候（phase3.sql 没跑）静默退回名字首字。 */

  const PROFILES = {};

  async function loadProfiles() {
    try {
      const rows = await api('public_profiles', 'select=id,nickname,avatar_url');
      rows.forEach((r) => { PROFILES[r.id] = r; });
    } catch (e) { /* 没有视图就算了 */ }
  }

  /* ---------- 卡片模板 ---------- */

  /* 头像里的那个字：成员 A → A；李四 → 李 */
  const initialOf = (name) => {
    const n = String(name || '').trim();
    const m = /^成员\s*(.+)$/.exec(n);
    return (m ? m[1].charAt(0) : n.charAt(0)) || '·';
  };

  /* 成员卡的头像：上传的图 > 正版皮肤 > initial / 名字首字 */
  const avatarHtml = (m) => {
    const initial = m.initial || initialOf(m.name);
    const custom = String(m.avatar_url || '').trim();
    const mcId = String(m.mc_id || '').trim();
    const skin = window.BZSkin;

    if (custom) {
      return `<img src="${esc(custom)}" alt="" loading="lazy" decoding="async" data-fallback="${esc(initial)}">`;
    }
    if (mcId && skin) return skin.imgHtml(mcId, initial);
    return esc(initial);
  };

  /* 帖子 / 评论的头像：用的是账号资料，没有皮肤这回事 */
  const userAvatar = (who) => {
    const initial = initialOf(who.name);
    if (who.avatar) {
      return `<img src="${esc(who.avatar)}" alt="" loading="lazy" decoding="async" data-fallback="${esc(initial)}">`;
    }
    return esc(initial);
  };

  /* 帖子的作者信息：优先用账号资料（能改名、能换头像），
     帖子自带的 author_name 只在资料读不到时兜底。 */
  const authorOf = (row) => {
    const pf = row.author_id ? PROFILES[row.author_id] : null;
    return {
      id: row.author_id || '',
      name: (pf && pf.nickname) || row.author_name || '匿名',
      avatar: (pf && pf.avatar_url) || '',
      group: row.author_group || '',
    };
  };

  const postHref = (p) => '/main/p/?id=' + encodeURIComponent(p.id);

  /* ---------- 互链 ----------
     帖子可以挂一个「关联对象」：作品 / 投影 / 另一篇帖子 / 文章。
     只存类型 + 标识 + 标题快照，渲染时拼回链接，不用回表。 */
  const LINK_KIND = { work: '作品', projection: '投影', post: '帖子', article: '文章' };

  const linkHref = (kind, ref) => {
    const id = encodeURIComponent(String(ref || ''));
    if (!ref) return '';
    if (kind === 'work') return '/main/work/?id=' + id;
    if (kind === 'projection') return '/main/projection/?id=' + id;
    if (kind === 'post') return '/main/p/?id=' + id;
    if (kind === 'article') return '/main/a/?slug=' + id;
    return '';
  };

  /* 从粘贴的站内链接里认出类型和标识；认不出就返回 null */
  const parseLink = (raw) => {
    const s = String(raw || '').trim();
    if (!s) return null;
    let url;
    try { url = new URL(s, location.origin); } catch (e) { return null; }
    if (url.origin !== location.origin) return null;
    const q = url.searchParams;
    if (/^\/main\/work\/?$/.test(url.pathname) && q.get('id')) return { kind: 'work', ref: q.get('id') };
    if (/^\/main\/projection\/?$/.test(url.pathname) && q.get('id')) return { kind: 'projection', ref: q.get('id') };
    if (/^\/main\/p\/?$/.test(url.pathname) && q.get('id')) return { kind: 'post', ref: q.get('id') };
    if (/^\/main\/a\/?$/.test(url.pathname) && q.get('slug')) return { kind: 'article', ref: q.get('slug') };
    return null;
  };

  const linkChip = (p) => {
    const href = linkHref(p.link_kind, p.link_ref);
    if (!href) return '';
    const label = LINK_KIND[p.link_kind] || '关联';
    const title = p.link_title || p.link_ref;
    return `<a class="topic-link" href="${esc(href)}" data-kind="${esc(p.link_kind)}">
      <span class="tl-kind">${esc(label)}</span>
      <span class="tl-title">${esc(title)}</span>
      <span class="tl-go" aria-hidden="true">↗</span>
    </a>`;
  };

  const postCard = (p) => {
    const anon = !!p.is_anonymous;
    const who = authorOf(p);
    const excerpt = md.plain(p.body, 150);
    const hasImg = String(p.body || '').indexOf('![') >= 0;
    const name = anon ? '树洞' : who.name;
    const group = anon ? '匿名' : who.group;
    const whoName = `${esc(name)}<small>${esc(group)}</small>`;
    const whoHtml = !anon && who.id && PROFILES[who.id]
      ? `<a class="who" href="/main/islander/?id=${encodeURIComponent(who.id)}">${whoName}</a>`
      : `<div class="who">${whoName}</div>`;
    const avHtml = anon
      ? '<span class="avatar is-tree" aria-hidden="true">洞</span>'
      : `<span class="avatar${who.avatar ? ' has-skin' : ''}">${userAvatar(who)}</span>`;
    return `<article class="topic${p.pinned ? ' is-pinned' : ''}${anon ? ' is-tree' : ''}" data-cat="${esc(p.category || 'daily')}" data-reveal data-post="${esc(p.id)}">
      <div class="topic-head">
        ${avHtml}
        ${whoHtml}
        ${p.pinned ? '<span class="tag-pin">置顶</span>' : ''}
        ${anon ? '<span class="tag-tree">树洞</span>' : ''}
        <span class="when">${esc(ago(p.created_at))}</span>
      </div>
      <a class="topic-open" href="${postHref(p)}">
        <h2>${esc(p.title || '（无标题）')}</h2>
        ${excerpt ? `<p>${esc(excerpt)}</p>` : ''}
        ${p.cover_url ? `<div class="topic-img"><img src="${esc(p.cover_url)}" alt="${esc(p.title || '')}" loading="lazy" decoding="async"${p.id ? ` style="view-transition-name: post-cover-${esc(p.id)}"` : ''}></div>` : ''}
        ${!p.cover_url && hasImg ? '<span class="topic-more">含图片 · 点开看</span>' : ''}
      </a>
      ${linkChip(p)}
      <div class="topic-actions">
        <button class="act like" type="button" data-like="${esc(p.id)}" aria-pressed="false" aria-label="点赞">${ICON.heart}<b>${p.likes || 0}</b></button>
        <a class="act" href="${postHref(p)}#comments" aria-label="评论">${ICON.chat}<b>${p.comments || 0}</b></a>
        <button class="act" type="button" data-share="${esc(p.id)}" aria-label="分享">${ICON.share}<span>分享</span></button>
        <span class="act views" title="浏览量">${ICON.eye}<b>${p.views || 0}</b></span>
      </div>
    </article>`;
  };

  const articleRow = (a) => `<a class="post-row" href="/main/a/?slug=${esc(a.slug)}" data-type="${esc(a.kind)}" data-reveal>
      <span class="when">${esc(day(a.published_on))}</span>
      <div>
        <div class="badges">${a.pinned ? '<span class="badge-pin">置顶</span>' : ''}<span class="badge-type${a.kind === 'notice' ? ' is-notice' : ''}">${esc(LABEL_KIND[a.kind] || '随笔')}</span></div>
        <h3>${esc(a.title)}</h3>
        <p>${esc(a.excerpt || md.plain(a.body, 110))}</p>
        <div class="byline"><span class="who">${esc([a.author_group, a.author_name].filter(Boolean).join(' · '))}</span><span>${a.read_minutes ? a.read_minutes + ' 分钟' : ''}</span></div>
      </div>
      ${ICON.go}
    </a>`;

  const memberCard = (m) => `<article class="member" data-reveal>
      <div class="avatar${m.avatar_url || m.mc_id ? ' has-skin' : ''}">${avatarHtml(m)}</div>
      <h3>${esc(m.name)}</h3>
      <div class="m-role">${esc(m.group_name || '')}</div>
      <p>${esc(m.note || '')}</p>
      <div class="since">${m.since ? '加入 ' + esc(m.since) : ''}</div>
    </article>`;

  /* 管理层卡：跟静态那三张一个结构，第一张用深色 */
  const coreCard = (m, isLead) => {
    const tags = String(m.tags || '').split(/[,，]/).map((t) => t.trim()).filter(Boolean);
    return `<article class="core-card${isLead ? ' is-lead' : ''}" data-reveal>
      <div class="core-top">
        <div class="avatar${m.avatar_url || m.mc_id ? ' has-skin' : ''}">${avatarHtml(m)}</div>
        <div>
          <h3>${esc(m.name)}</h3>
          <div class="m-role">${esc(m.group_name || '')}</div>
        </div>
      </div>
      <p>${esc(m.note || '')}</p>
      ${tags.length ? `<div class="core-tags">${tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
      <div class="core-foot">${esc(m.since || '')}</div>
    </article>`;
  };

  const thanksRow = (m) => memberCard(m); // 鸣谢卡和成员卡同款：头像 / 名字 / 类型 / 说明

  const workCard = (w) => {
    const href = w.link || (w.id ? '/main/work/?id=' + encodeURIComponent(w.id) : '');
    const tag = href ? 'a' : 'div';
    return `<${tag} class="work"${href ? ` href="${esc(href)}"` : ''} data-cat="${esc(w.category || 'build')}" data-reveal>
      <div class="plate${w.cover_url ? ' has-cover' : ''}">
        ${w.cover_url
          ? `<img class="plate-img" src="${esc(w.cover_url)}" alt="${esc(w.title || '')}" loading="lazy" decoding="async"${href.indexOf('/main/work/?id=') === 0 && w.id ? ` style="view-transition-name: work-cover-${esc(w.id)}"` : ''}>`
          : `<span class="glyph">${esc(w.glyph || '洲')}</span>`}
        <span class="tag">${esc(LABEL_WORK[w.category] || '建筑')}</span>
      </div>
      <div class="work-body">
        <h3>${esc(w.title)}</h3>
        <p>${esc(w.description || '')}</p>
        <div class="work-meta"><span>${esc(LABEL_WORK[w.category] || '')}</span><span>${esc(w.year || '')}</span></div>
      </div>
    </${tag}>`;
  };

  /* 人数写法：后台 members.count_format 里的 {n} 替换成数字，没配就用默认 */
  const fmtCount = (key, n, fallback) => {
    const cf = COPY.members && COPY.members.count_format;
    const tpl = cf && typeof cf[key] === 'string' && cf[key] ? cf[key] : fallback;
    return tpl.replace('{n}', String(n));
  };

  /* 活动时间：优先用后台填的 start_at；老数据只有 12.28 / 2026.12.28
     这种文字日期时，按当天 20:00 估一个，只用于判断结束和日历。 */
  const eventTime = (e) => {
    if (e.start_at) {
      const d = new Date(e.start_at);
      if (!Number.isNaN(d.getTime())) return d;
    }
    const d0 = String(e.event_date || '').trim();
    let m = /^(\d{4})\.(\d{1,2})\.(\d{1,2})/.exec(d0);
    if (!m) m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(d0);
    if (m) return new Date(+m[1], +m[2] - 1, +m[3], 20, 0);
    m = /^(\d{1,2})\.(\d{1,2})/.exec(d0);
    if (m) {
      const now = new Date();
      let d = new Date(now.getFullYear(), +m[1] - 1, +m[2], 20, 0);
      if (d.getTime() < now.getTime() - 86400000 * 180) d.setFullYear(d.getFullYear() + 1);
      return d;
    }
    return null;
  };

  const eventState = (e) => {
    const d = eventTime(e);
    if (!d) return '<span class="state"></span>';
    return d.getTime() >= Date.now()
      ? '<span class="state is-live">筹备中</span>'
      : '<span class="state is-past">已结束</span>';
  };

  const eventFace = (p) => {
    const name = (p && p.name) || '成员';
    const pic = (p && p.avatar_url) || '';
    return `<span class="event-face" title="${esc(name)}">${pic
      ? `<img src="${esc(pic)}" alt="" loading="lazy" decoding="async" data-fallback="${esc(initialOf(name))}">`
      : esc(initialOf(name))}</span>`;
  };

  const eventRow = (e, rsvp) => {
    const d = eventTime(e);
    const past = !!d && d.getTime() < Date.now();
    const mine = (rsvp && rsvp.mine) || '';
    const going = rsvp ? (rsvp.going || 0) : 0;
    const wait = rsvp ? (rsvp.waitlist || 0) : 0;
    const cap = Number(e.capacity) > 0 ? Number(e.capacity) : 0;
    const canRsvp = !!rsvp;
    const faces = (rsvp && Array.isArray(rsvp.faces)) ? rsvp.faces : [];

    const label = past
      ? '已结束'
      : mine === 'going' ? '已报名'
        : mine === 'waitlist' ? '候补中' : '报名';

    return `<article class="event${past ? ' is-past' : ''}" id="event-${esc(e.id)}" data-reveal>
      <div class="date">${esc(e.event_date || '')}</div>
      <div class="event-main">
        <h3>${esc(e.title)}</h3>
        <p>${esc(e.description || '')}${e.place ? ' · ' + esc(e.place) : ''}</p>
        ${e.recap ? `<p class="event-recap">${esc(e.recap)}</p>` : ''}
        ${canRsvp || (d && !past) ? `<div class="event-signup">
          ${canRsvp ? `<div class="event-faces">${faces.map(eventFace).join('')}</div>
          <span class="event-count">${going}${cap ? ' / ' + cap : ''} 人已报名${wait ? ' · 候补 ' + wait : ''}</span>
          <button class="event-rsvp${mine ? ' is-on' : ''}" type="button"
            data-rsvp="${esc(e.id)}" data-state="${esc(mine)}" data-capacity="${cap}"
            ${past ? 'disabled' : ''}
            title="${past ? '活动已经结束' : mine ? '点一下取消报名' : '报名这个活动'}">${label}</button>` : ''}
          ${d && !past ? `<button class="event-cal" type="button" data-ics="${esc(e.id)}"
            data-ics-title="${esc(e.title || '')}" data-ics-time="${esc(d.toISOString())}"
            data-ics-place="${esc(e.place || '')}" data-ics-desc="${esc(e.description || '')}"
            title="下载日历文件">日历</button>` : ''}
        </div>` : ''}
      </div>
      ${eventState(e)}
    </article>`;
  };

  /* 历史条目：有图就带缩略图，点开由 assets/gallery.js 接管 */
  const historyRow = (h) => `<article class="town-item${h.image_url ? ' has-shot' : ''}" data-reveal>
      <div class="town-year">${esc(h.year)}</div>
      <div class="town-body">
        <h3>${esc(h.title)}</h3>
        <p>${esc(h.description || '')}</p>
        ${h.image_url ? `<button class="town-shot" type="button"
            data-shot="${esc(h.image_url)}"
            data-shot-title="${esc(h.title || '')}"
            data-shot-year="${esc(h.year || '')}"
            data-shot-note="${esc(h.description || '')}"
            aria-label="放大看这张图">
            <img src="${esc(h.image_url)}" alt="${esc(h.title || '')}" loading="lazy" decoding="async">
            <span>放大看</span>
          </button>` : ''}
      </div>
    </article>`;

  /* 机器坐标：整块点一下复制 */
  const machineCard = (m) => `<article class="machine" data-reveal>
      <div class="m-head"><b>${esc(m.name)}</b></div>
      <button class="m-coords" type="button" data-copy-coord="${esc(m.coords)}" title="点一下复制坐标">
        <code>${esc(m.coords)}</code>
        <span class="m-tip">复制</span>
      </button>
      ${m.note ? `<p>${esc(m.note)}</p>` : ''}
    </article>`;

  /* 群务选举：只显示当期（term 为空算长期；都对不上就把全部拿出来，别让页面空掉） */
  const termNow = () => {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
  };

  const currentSeats = (rows) => {
    const now = termNow();
    const hit = rows.filter((r) => !r.term || String(r.term).trim() === now);
    return hit.length ? hit : rows;
  };

  /* 名单：一行三格的卡片，镇长独占上面一整行 */
  const seatCard = (s, lead) => {
    const who = String(s.name || '').trim();
    return `<article class="seat${lead ? ' is-lead' : ''}" data-reveal>
      <div class="seat-role">${esc(s.seat)}</div>
      ${who
        ? `<div class="seat-name">${esc(who)}</div>`
        : '<div class="seat-name is-empty">待定</div>'}
      ${s.note ? `<p>${esc(s.note)}</p>` : ''}
      ${s.term ? `<span class="seat-term">${esc(s.term)}</span>` : ''}
    </article>`;
  };

  const rosterHtml = (rows) => {
    const seatOf = (r) => String(r.seat || '').trim();
    const isLead = (r) => seatOf(r) === '镇长';
    const isHead = (r) => /主管$/.test(seatOf(r));
    const isVice = (r) => /大副$/.test(seatOf(r));

    const lead = rows.filter(isLead);
    const heads = rows.filter((r) => !isLead(r) && isHead(r));
    const vices = rows.filter((r) => !isLead(r) && isVice(r));
    const rest = rows.filter((r) => !isLead(r) && !isHead(r) && !isVice(r));

    return lead.map((r) => seatCard(r, true)).join('')
      + heads.map((r) => seatCard(r)).join('')
      + vices.map((r) => seatCard(r)).join('')
      + rest.map((r) => seatCard(r)).join('');
  };

  /* 本期 / 下次换选：每月 1 日 */
  function paintElectDates() {
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const term = now.getFullYear() + ' 年 ' + (now.getMonth() + 1) + ' 月';
    const fmt = next.getFullYear() + '.' + String(next.getMonth() + 1).padStart(2, '0') + '.01';
    document.querySelectorAll('[data-term-now]').forEach((el) => { el.textContent = term; });
    document.querySelectorAll('[data-next-election]').forEach((el) => { el.textContent = fmt; });
  }

  /* 空状态：社区页没有数据时用它，不拿假帖子糊弄人。
     不再放「发第一条」按钮——发布入口在右上角已经有一个，一个功能只留一个按钮。 */
  const blankCard = (kind) => {
    if (kind === 'articles') {
      return `<div class="feed-blank" data-reveal>
        <b>这里还没有文章</b>
        <p>复盘、方法、公告这类长内容都会放在这里。写好了交给运营组，或者等我们有空。</p>
      </div>`;
    }
    if (kind === 'machines') {
      return `<div class="feed-blank" data-reveal>
        <b>还没有录机器</b>
        <p>管理员在后台「机器坐标」里加一条，这里就会出现。</p>
      </div>`;
    }
    if (kind === 'works') {
      return `<div class="feed-blank" data-reveal>
        <b>还没有公开的工程</b>
        <p>做完的项目会陆续放到这里。想看施工中的东西，可以去社区动态里翻。</p>
      </div>`;
    }
    if (kind === 'members') {
      return `<div class="feed-blank" data-reveal>
        <b>还没有公开成员</b>
        <p>管理员在后台「成员」里把人加进来，这里就会出现。</p>
      </div>`;
    }
    if (kind === 'history') {
      return `<div class="feed-blank" data-reveal>
        <b>还没有写到历史里</b>
        <p>镇子还在长，等有值得记下来的节点，管理员会补上。</p>
      </div>`;
    }
    if (kind === 'seats') {
      const tip = copyGet('election.empty');
      return `<div class="feed-blank" data-reveal>
        <b>本期名单还没贴出来</b>
        <p>${esc(typeof tip === 'string' && tip ? tip : '每月 1 日换选，名单由管理员在后台「群务选举」里更新。')}</p>
      </div>`;
    }
    if (kind === 'events') {
      return `<div class="feed-blank" data-reveal>
        <b>最近没有安排活动</b>
        <p>灯会、开放日这类都是想做就做。有想一起玩的东西，去「加入」页说一声。</p>
        <a class="btn btn-ghost" href="/main/join/">去说一声 →</a>
      </div>`;
    }
    return `<div class="feed-blank" data-reveal>
      <b>还没有人发过动态</b>
      <p>第一条就等你。审核过了就会出现在这里。</p>
      <button class="btn btn-ghost" type="button" data-publish>写第一条 →</button>
    </div>`;
  };

  /* ---------- 各页应用 ---------- */

  const swap = (container, html) => {
    if (!container || !html) return false;
    container.innerHTML = html;
    return true;
  };

  async function run() {
    const need = [];
    const feedList = $('#feedList');
    const treeList = $('#thList');
    const postList = $('#postList');
    const membersBox = $('.members');
    const coreGrid = $('#coreGrid');
    const thanksList = $('#thanksList');
    const worksGrid = $('#worksGrid');
    const eventsBox = $('.events');
    const townBox = $('.town');
    const machineList = $('#machineList');
    const seatList = $('#seatList');

    // 定时帖到点翻牌：先翻再读，刚过点的那条能立刻出现在列表里。
    // phase18 没跑时这个函数不存在，静默跳过。
    if (feedList || treeList) {
      try { await rpc('publish_due_posts'); } catch (e) { /* 没这函数就用旧逻辑 */ }
    }

    // 文案由 site-copy.js 并行处理；这里只管列表数据，最后等文案就位再揭幕

    // 社区页要显示作者头像，先把资料拿到
    const needProfiles = !!(feedList || postList);
    const profilesLoad = needProfiles ? loadProfiles() : Promise.resolve();

    if (feedList) need.push(api('posts', FEED_Q + '&limit=' + PAGE_SIZE));
    if (treeList) need.push(api('posts', TREE_Q + '&limit=' + PAGE_SIZE));
    if (postList) need.push(api('articles', ARTICLE_Q + '&limit=' + PAGE_SIZE));
    if (membersBox) need.push(api('members', 'select=*&status=eq.published&order=sort.asc'));
    if (worksGrid) need.push(api('works', 'select=*&status=eq.published&order=sort.asc'));
    if (eventsBox) need.push(api('events', 'select=*&status=eq.published&order=sort.asc'));
    if (townBox) need.push(api('history_items', 'select=*&status=eq.published&order=sort.asc'));
    if (machineList) need.push(api('machines', 'select=*&status=eq.published&order=sort.asc'));
    if (seatList) need.push(api('election_seats', 'select=*&status=eq.published&order=sort.asc'));

    // 活动报名概况和活动列表并行拿；phase9 没跑就返回 null，不显示报名控件
    const rsvpLoad = eventsBox
      ? Promise.resolve().then(() => rpc('events_rsvp_overview')).catch(() => null)
      : Promise.resolve(null);

    const results = await Promise.allSettled(need);
    const rsvpMap = await rsvpLoad;
    await profilesLoad;

    let i = 0;
    const take = () => {
      const r = results[i++];
      return r.status === 'fulfilled' ? r.value : null;
    };

    let touched = false;

    let feedRows = null;
    let articleRows = null;

    // 社区页的数据容器带 data-allow-empty：空了就显示空状态，不回退到假内容
    if (feedList) {
      let rows = take();
      // 没跑 phase18 时 is_anonymous 不存在，带条件的查询会失败：退回老查询，本地过滤
      if (!rows) {
        const all = await api('posts', POST_Q + '&limit=' + PAGE_SIZE).catch(() => null);
        rows = all ? all.filter((r) => !r.is_anonymous) : [];
      }
      {
        const list = rows || [];
        feedRows = list;
        touched = swap(feedList, list.length ? list.map(postCard).join('') : blankCard('posts')) || touched;
        feedList.classList.toggle('is-blank', !list.length);
        reveal(feedList);
        if (list.length >= PAGE_SIZE) mountMore(feedList, 'posts', list.length);
      }
    }
    if (treeList) {
      const rows = take();
      const list = rows || [];
      if (!rows) {
        // 查询直接失败（多半是数据库还没升级），给一句人话而不是空白
        touched = swap(treeList, `<div class="feed-blank" data-reveal>
          <b>树洞正在开凿</b>
          <p>这块还没开通，过两天再来看看。想写的东西先发在社区动态里也一样。</p>
        </div>`) || touched;
      } else {
        touched = swap(treeList, list.length ? list.map(postCard).join('') : `<div class="feed-blank" data-reveal>
          <b>树洞里还没有声音</b>
          <p>不用署名，说一句就走。第一句等你说。</p>
          <button class="btn btn-ghost" type="button" data-publish="treehole">＋ 写一句</button>
        </div>`) || touched;
      }
      reveal(treeList);
      treeList.classList.toggle('is-blank', !list.length);
    }
    if (postList) {
      const rows = take();
      const allowEmpty = postList.hasAttribute('data-allow-empty');
      if (rows || allowEmpty) {
        const list = rows || [];
        articleRows = list;
        if (list.length) {
          touched = swap(postList, list.map(articleRow).join('')) || touched;
          reveal(postList);
          if (list.length >= PAGE_SIZE) mountMore(postList, 'articles', list.length);
        } else if (allowEmpty) {
          touched = swap(postList, blankCard('articles')) || touched;
          reveal(postList);
        }
      }
    }
    if (membersBox) {
      const rows = take();
      if (rows) {
        const by = (sec) => rows.filter((r) => r.section === sec);
        const core = by('core');
        const members = by('member');
        const thanks = by('thanks');
        const coreSec = $('#core');
        const teamSec = $('#team');
        const thanksSec = $('#thanks');

        if (core.length) {
          touched = swap(coreGrid, core.map((m, i) => coreCard(m, i === 0)).join('')) || touched;
          reveal(coreGrid);
          const c = $('#coreCount');
          if (c) c.textContent = fmtCount('core', core.length, '{n} 人');
          if (coreSec) coreSec.hidden = false;
        } else if (coreSec) {
          coreSec.hidden = true;
        }

        if (members.length) {
          touched = swap(membersBox, members.map(memberCard).join('')) || touched;
          reveal(membersBox);
          const c = $('#teamCount');
          if (c) c.textContent = fmtCount('team', members.length, '{n} 人 · 还差你');
          if (teamSec) teamSec.hidden = false;
        } else if (!core.length && !thanks.length) {
          // 三段都空：在「成员」这一段给一个真正的空状态
          touched = swap(membersBox, blankCard('members')) || touched;
          reveal(membersBox);
          const c = $('#teamCount');
          if (c) c.textContent = '0 人';
          if (teamSec) teamSec.hidden = false;
        } else if (teamSec) {
          teamSec.hidden = true;
        }

        if (thanks.length) {
          touched = swap(thanksList, thanks.map(thanksRow).join('')) || touched;
          reveal(thanksList);
          const c = $('#thanksCount');
          if (c) c.textContent = fmtCount('thanks', thanks.length, '{n} 位');
          if (thanksSec) thanksSec.hidden = false;
        } else if (thanksSec) {
          thanksSec.hidden = true;
        }
      }
    }
    if (worksGrid) {
      const rows = take();
      const allowEmpty = worksGrid.hasAttribute('data-allow-empty');
      if (rows || allowEmpty) {
        const list = rows || [];
        touched = swap(worksGrid, list.length
          ? list.map(workCard).join('')
          : blankCard('works')) || touched;
        worksGrid.classList.remove('is-loading', 'cms-skeleton');
        reveal(worksGrid);
        if (list.length) setStat('works-count', list.length);
      }
    }
    if (eventsBox) {
      const rows = take();
      const allowEmpty = eventsBox.hasAttribute('data-allow-empty');
      if (rows || allowEmpty) {
        const list = rows || [];
        if (list.length) {
          const rsvpOf = rsvpMap || {};
          touched = swap(eventsBox, list.map((e) => eventRow(e, rsvpOf[e.id])).join('')) || touched;
          reveal(eventsBox);
        } else if (allowEmpty) {
          touched = swap(eventsBox, blankCard('events')) || touched;
          reveal(eventsBox);
        }
      }
    }
    if (townBox) {
      const rows = take();
      const allowEmpty = townBox.hasAttribute('data-allow-empty');
      if (rows || allowEmpty) {
        const list = rows || [];
        touched = swap(townBox, list.length
          ? list.map(historyRow).join('')
          : blankCard('history')) || touched;
        reveal(townBox);
      }
    }
    if (machineList) {
      const rows = take();
      const allowEmpty = machineList.hasAttribute('data-allow-empty');
      if (rows || allowEmpty) {
        const list = rows || [];
        touched = swap(machineList, list.length ? list.map(machineCard).join('') : blankCard('machines')) || touched;
        reveal(machineList);
      }
    }
    if (seatList) {
      const rows = take();
      const allowEmpty = seatList.hasAttribute('data-allow-empty');
      if (rows || allowEmpty) {
        const list = currentSeats(rows || []);
        touched = swap(seatList, list.length ? rosterHtml(list) : blankCard('seats')) || touched;
        reveal(seatList);
        paintElectDates();
      }
    }
    // 文案阶段收尾（通常早就完成了，这里只是兜个底）
    if (copyLayer && copyLayer.ready) {
      try { await copyLayer.ready; } catch (e) { /* 文案失败不影响数据 */ }
    }

    // 数据也就位了：揭开列表遮罩，让内容一起淡入
    document.documentElement.classList.add('cms-ready');
    document.dispatchEvent(new CustomEvent('bz:ready'));

    // 社区页真实统计：数字晚一点填没关系，别挡着页面亮出来
    if (document.querySelector('[data-stat]')) applyStats();

    // 右栏「今日热议」也来自真实帖子：评论多的排前面，一条都没有就整张藏起来
    if (feedList) syncHot(feedRows || []);

    if (touched) document.dispatchEvent(new CustomEvent('bz:render'));
    if (feedList) syncLikes();
    syncMyCard();
    syncCheckin();
    syncLeaderboard();
  }

  // 登录状态变了（换标签页登录/退出）也同步左栏
  if (window.BZAuth) {
    window.BZAuth.onChange(() => { syncMyCard(); });
  }

  /* ---------- 左栏草稿：发布 / 删除 ---------- */
  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-post-send], [data-post-drop]');
    if (!btn) return;
    e.preventDefault();
    const st = window.BZAuth ? await window.BZAuth.ready : null;
    if (!st || !st.session) return;
    const send = btn.hasAttribute('data-post-send');
    const id = send ? btn.dataset.postSend : btn.dataset.postDrop;
    if (!id) return;
    btn.disabled = true;
    try {
      if (send) {
        const { error } = await st.client.from('posts').update({ status: 'pending' }).eq('id', id);
        if (error) throw error;
        toast('已提交审核');
      } else {
        const { error } = await st.client.from('posts').delete().eq('id', id);
        if (error) throw error;
        toast('已删除');
      }
    } catch (err) {
      toast('没成功：' + ((err && err.message) || '未知错误'));
      btn.disabled = false;
      return;
    }
    syncMyCard();
  });

  /* ---------- 右栏：今日热议 ---------- */
  function syncHot(rows) {
    const card = document.querySelector('#hotCard');
    if (!card) return;
    const hot = rows
      .filter((r) => (r.comments || 0) + (r.likes || 0) > 0)
      .sort((a, b) => ((b.comments || 0) * 3 + (b.likes || 0)) - ((a.comments || 0) * 3 + (a.likes || 0)))
      .slice(0, 2);
    if (!hot.length) { card.hidden = true; return; }
    const body = card.querySelector('[data-hot-list]');
    if (!body) return;
    body.innerHTML = hot.map((r) => `<a class="hot" href="${postHref(r)}">
      <span class="hot-t">${esc(r.title || '（无标题）')}</span>
      <span>${r.comments || 0} 条评论 · ${r.likes || 0} 赞 · ${esc(ago(r.created_at))}</span>
    </a>`).join('');
    card.hidden = false;
    // 它是先 hidden 后显示的，进场观察器早就跳过了，补上 is-in 才会真的出现
    card.classList.add('is-in');
  }

  /* ---------- 左栏「我的社区」跟着登录状态变 ---------- */

  async function syncMyCard() {
    if (!window.BZAuth) return;
    const card = document.querySelector('.rail-left .rail-card');
    if (!card) return;
    const st = await window.BZAuth.ready;
    if (!st || !st.session) return; // 没登录就保持静态文案

    const name = (st.profile && st.profile.nickname) || '成员';
    const avatar = (st.profile && st.profile.avatar_url) || '';
    const active = window.BZAuth.isMember();

    let mine = [];
    try {
      mine = await api('posts', 'select=id,title,status,created_at,publish_at&author_id=eq.' + st.session.user.id + '&order=created_at.desc&limit=8');
    } catch (e) {
      // 没跑 phase18 时没有 publish_at 列，退回老查询
      try {
        mine = await api('posts', 'select=id,title,status,created_at&author_id=eq.' + st.session.user.id + '&order=created_at.desc&limit=8');
      } catch (e2) { /* 没权限就当没有 */ }
    }

    const who = card.querySelector('[data-me]');
    if (who) {
      who.innerHTML = `<span class="avatar${avatar ? ' has-skin' : ''}">${avatar
        ? `<img src="${esc(avatar)}" alt="" data-fallback="${esc(initialOf(name))}">`
        : esc(initialOf(name))}</span>
        <span>${esc(name)}</span>`;
    }

    const note = card.querySelector('.rail-note');
    if (note) {
      note.innerHTML = active
        ? '可以点赞、评论和投稿了。投稿会先进审核。'
        : '还差一个邀请码才能说话。';
    }

    const acts = card.querySelector('.rail-actions');
    if (acts) {
      // 发布入口只在右上角留一个，这里不重复放「投稿」
      acts.innerHTML = active
        ? '<a class="rail-btn is-solid" href="/main/account/">我的账号</a>'
        : '<a class="rail-btn is-solid" href="/main/account/">去激活</a>';
    }

    const feed = document.querySelector('#myFeed');
    if (feed) {
      if (!mine.length) {
        feed.innerHTML = '<p class="rail-empty">还没发过东西。投稿过审后会出现在这里。</p>';
      } else {
        feed.innerHTML = mine.map((r) => {
          if (r.status === 'published') {
            return `<a class="rail-row" href="${postHref(r)}"><span class="rr-t">${esc(r.title || '（无标题）')}</span><span>${esc(ago(r.created_at))}</span></a>`;
          }
          const tag = r.status === 'draft' ? '草稿' : r.status === 'scheduled' ? '定时' : '待审';
          const badge = r.status === 'draft' ? 'is-draft' : r.status === 'scheduled' ? 'is-scheduled' : 'is-pending';
          let sub = '';
          if (r.status === 'scheduled' && r.publish_at) {
            const d = new Date(r.publish_at);
            if (!Number.isNaN(d.getTime())) {
              const pad = (n) => String(n).padStart(2, '0');
              sub = `${d.getMonth() + 1}.${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
            }
          }
          return `<div class="rail-row is-draft">
            <span class="rr-t">${esc(r.title || '（无标题）')}</span>
            <span class="badge ${badge}"><i></i>${tag}</span>
            ${sub ? `<span class="rr-sub">${esc(sub)}</span>` : ''}
            <span class="rr-acts">
              ${r.status === 'draft' ? `<button type="button" data-post-send="${esc(r.id)}">发布</button>` : ''}
              <button type="button" data-post-drop="${esc(r.id)}">删除</button>
            </span>
          </div>`;
        }).join('');
      }
    }
  }

  /* ---------- 左栏：签到 ---------- */

  async function syncCheckin() {
    const box = document.querySelector('#checkinBox');
    if (!box || !window.BZAuth) return;
    const st = await window.BZAuth.ready;
    if (!st || !st.session) return; // 游客保留静态引导

    if (!window.BZAuth.isMember()) {
      box.innerHTML = `<p class="rail-note">账号还没激活，先兑换邀请码再签到。</p>
        <div class="rail-actions"><a class="rail-btn is-solid" href="/main/account/">去激活</a></div>`;
      return;
    }

    let card = null;
    try {
      card = await rpc('islander_card');
    } catch (e) {
      const holder = box.closest('.rail-card');
      if (holder) holder.hidden = true;  // phase9 没跑就不摆空卡
      return;
    }
    if (!card) return;

    const s = card.stats || {};
    const checked = (s.streak || 0) > 0;
    box.innerHTML = `
      <div class="checkin-line"><b>${s.streak || 0}</b><span>天连续</span><em>累计 ${s.checkins || 0} 天</em></div>
      <p class="rail-note">${checked ? '今天已经签过了，明天再来。' : '每天来一次，连续 7 天会拿到一枚徽章。'}</p>
      <div class="rail-actions">
        <button class="rail-btn is-solid" type="button" data-checkin ${checked ? 'disabled' : ''}>${checked ? '今天已签到' : '签到'}</button>
        <a class="rail-btn" href="/main/islander/?id=${esc(st.session.user.id)}">我的名片</a>
      </div>`;
  }

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-checkin]');
    if (!btn || !window.BZAuth) return;
    btn.disabled = true;
    btn.textContent = '签到中…';
    try {
      const r = await rpc('check_in');
      toast(r && r.streak ? `签到成功，连续 ${r.streak} 天` : '签到成功');
      syncCheckin();
    } catch (err) {
      btn.disabled = false;
      btn.textContent = '签到';
      toast(err.message || '签到没成功');
    }
  });

  /* ---------- 右栏：本周活跃 ---------- */

  async function syncLeaderboard() {
    const card = document.querySelector('#activeCard');
    if (!card) return;

    let data = null;
    try {
      data = await rpc('activity_leaderboard');
    } catch (e) {
      return;
    }
    const top = (data && Array.isArray(data.top)) ? data.top : [];
    const body = card.querySelector('[data-active-list]');
    if (!body) return;

    if (!top.length) {
      card.hidden = true;
      return;
    }

    body.innerHTML = top.map((r) => {
      const who = { name: r.name, avatar: r.avatar_url || '' };
      return `<a class="active-row" href="/main/islander/?id=${esc(r.id)}">
        <span class="active-rank">${r.rank}</span>
        <span class="avatar${who.avatar ? ' has-skin' : ''}">${userAvatar(who)}</span>
        <span class="active-name">${esc(r.name)}</span>
        <b>${r.points}</b>
      </a>`;
    }).join('');

    if (data.me) {
      body.insertAdjacentHTML('beforeend',
        `<div class="active-me">你本周第 ${data.me.rank} 名 · ${data.me.points} 分</div>`);
    }

    card.hidden = false;
    card.classList.add('is-in');
  }

  /* ---------- 点赞：登录 + 已激活才能点 ---------- */

  const countOf = (btn) => {
    const b = btn.querySelector('b');
    if (b) {
      const v = parseInt(b.textContent.replace(/\D/g, ''), 10);
      return { node: b, value: Number.isNaN(v) ? 0 : v };
    }
    const t = Array.from(btn.childNodes).reverse().find((n) => n.nodeType === 3);
    const v = t ? parseInt(t.textContent.trim(), 10) : NaN;
    return { node: t, value: Number.isNaN(v) ? 0 : v };
  };

  async function syncLikes() {
    if (!window.BZAuth) return;
    const st = await window.BZAuth.ready;
    const btns = Array.from(document.querySelectorAll('.act[data-like]'));
    if (!btns.length) return;
    let mine = new Set();
    if (st && st.session) {
      try {
        const rows = await api('likes', 'select=post_id&user_id=eq.' + st.session.user.id);
        mine = new Set(rows.map((r) => r.post_id));
      } catch (e) { /* 读不到就当没点过 */ }
    }
    btns.forEach((b) => {
      const on = mine.has(b.dataset.like);
      b.setAttribute('aria-pressed', String(on));
      b.classList.toggle('is-on', on);
    });
  }

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('.act[data-like]');
    if (!btn || !window.BZAuth) return;
    e.preventDefault();
    const st = window.BZAuth.state;
    if (!st.session) {
      location.href = '/main/account/?next=' + encodeURIComponent(location.pathname + location.search);
      return;
    }
    if (!window.BZAuth.isMember()) {
      location.href = '/main/account/';
      return;
    }

    const id = btn.dataset.like;
    const on = btn.getAttribute('aria-pressed') === 'true';
    const { node, value } = countOf(btn);
    btn.disabled = true;

    const q = on
      ? st.client.from('likes').delete().eq('post_id', id).eq('user_id', st.session.user.id)
      : st.client.from('likes').insert({ post_id: id, user_id: st.session.user.id });
    const { error } = await q;

    btn.disabled = false;
    if (error) {
      if (node) node.textContent = ' ' + value;
      return;
    }
    btn.setAttribute('aria-pressed', String(!on));
    btn.classList.toggle('is-on', !on);
    if (node) node.textContent = ' ' + Math.max(0, value + (on ? -1 : 1));
  });

  /* ---------- 分享：能走系统分享就走，不能就复制链接 ---------- */

  const toast = (text) => {
    let el = document.querySelector('.bz-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'bz-toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('is-on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('is-on'), 1900);
  };

  window.BZToast = toast;

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-share]');
    if (!btn) return;
    e.preventDefault();
    const id = btn.dataset.share;
    const url = location.origin + '/main/p/?id=' + encodeURIComponent(id);
    const title = (document.querySelector('.topic[data-post="' + id + '"] h2') || {}).textContent || '白鹭洲 · 社区';
    if (navigator.share) {
      try {
        await navigator.share({ title, url });
        return;
      } catch (err) { /* 用户取消就退回复制 */ }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('链接已复制，发给别人吧');
    } catch (err) {
      window.prompt('复制这个链接：', url);
    }
  });

  /* ---------- 复制机器坐标 ---------- */

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-copy-coord]');
    if (!btn) return;
    const text = btn.dataset.copyCoord || '';
    try {
      await navigator.clipboard.writeText(text);
      btn.classList.add('is-copied');
      const tip = btn.querySelector('.m-tip');
      if (tip) tip.textContent = '已复制';
      clearTimeout(btn._copyTimer);
      btn._copyTimer = window.setTimeout(() => {
        btn.classList.remove('is-copied');
        if (tip) tip.textContent = '复制';
      }, 1600);
      toast('已复制：' + text);
    } catch (err) {
      window.prompt('复制这个坐标：', text);
    }
  });

  /* ---------- 活动报名 / 日历 ---------- */

  const paintEventCount = (row, data) => {
    const el = row && row.querySelector('.event-count');
    if (!el) return;
    const cap = Number(data.capacity) > 0 ? Number(data.capacity) : 0;
    el.textContent = (data.going || 0) + (cap ? ' / ' + cap : '') + ' 人已报名' +
      (data.waitlist ? ' · 候补 ' + data.waitlist : '');
  };

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-rsvp]');
    if (btn) {
      e.preventDefault();
      if (!window.BZAuth) {
        location.href = '/main/account/?next=' + encodeURIComponent('/main/events/');
        return;
      }
      const st = await window.BZAuth.ready;
      if (!st || !st.session) {
        location.href = '/main/account/?next=' + encodeURIComponent('/main/events/');
        return;
      }
      if (!window.BZAuth.isMember()) {
        location.href = '/main/account/';
        return;
      }

      const id = btn.dataset.rsvp;
      const was = btn.dataset.state;
      const oldText = btn.textContent;
      btn.disabled = true;
      btn.textContent = '处理中…';
      try {
        const data = await rpc(was ? 'cancel_rsvp' : 'rsvp_event', { p_event: id });
        const next = data && (data.status === 'going' || data.status === 'waitlist')
          ? data.status : '';
        btn.dataset.state = next;
        btn.classList.toggle('is-on', !!next);
        btn.textContent = next === 'going' ? '已报名' : next === 'waitlist' ? '候补中' : '报名';
        const row = btn.closest('.event');
        paintEventCount(row, data || {});
        // 名额变化会牵动候补转正，头像也一起刷新
        rpc('events_rsvp_overview').then((ov) => {
          const info = ov && ov[id];
          if (!info) return;
          paintEventCount(row, info);
          const facesEl = row && row.querySelector('.event-faces');
          if (facesEl) facesEl.innerHTML = (info.faces || []).map(eventFace).join('');
        }).catch(() => { /* 头像刷新失败不影响操作 */ });
        toast(next === 'going' ? '报名成功'
          : next === 'waitlist' ? '名额满了，已进候补'
            : '已取消报名');
      } catch (err) {
        btn.textContent = oldText;
        toast(err.message || '操作没成功');
      }
      btn.disabled = false;
      return;
    }

    const cal = e.target.closest('[data-ics]');
    if (cal) {
      e.preventDefault();
      const start = new Date(cal.dataset.icsTime || '');
      if (Number.isNaN(start.getTime())) return;
      const end = new Date(start.getTime() + 2 * 3600000);
      const stamp = (d) => d.getUTCFullYear() +
        String(d.getUTCMonth() + 1).padStart(2, '0') +
        String(d.getUTCDate()).padStart(2, '0') + 'T' +
        String(d.getUTCHours()).padStart(2, '0') +
        String(d.getUTCMinutes()).padStart(2, '0') +
        String(d.getUTCSeconds()).padStart(2, '0') + 'Z';
      const text = (v) => String(v || '')
        .replace(/\\/g, '\\\\').replace(/;/g, '\\;')
        .replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
      const title = cal.dataset.icsTitle || '白鹭洲活动';
      const lines = [
        'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//bailuzhou//CN',
        'BEGIN:VEVENT',
        'UID:event-' + cal.dataset.ics + '@bailuzhou.top',
        'DTSTAMP:' + stamp(new Date()),
        'DTSTART:' + stamp(start),
        'DTEND:' + stamp(end),
        'SUMMARY:' + text(title),
        'LOCATION:' + text(cal.dataset.icsPlace || ''),
        'DESCRIPTION:' + text(cal.dataset.icsDesc || ''),
        'END:VEVENT', 'END:VCALENDAR',
      ];
      const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = title.replace(/[\\/:*?"<>|]/g, '-') + '.ics';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      toast('日历文件已下载');
    }
  });

  /* ---------- 发布动态 ---------- */

  let pmCat = 'daily';
  let pmMode = 'dynamic';   // dynamic 实名动态 / treehole 树洞
  let pmWhen = 'now';       // now 立即投稿 / draft 存草稿 / schedule 定时
  let pmLink = null;        // { kind, ref, title }

  const sayPm = (text, ok) => {
    const m = $('#pmMsg');
    if (!m) return;
    m.textContent = text;
    m.classList.toggle('ok', !!ok);
    m.hidden = false;
  };
  const hidePm = () => {
    const m = $('#pmMsg');
    if (m) m.hidden = true;
  };

  /* 哪一格错了就在哪一格标出来，不再只往弹窗底部塞一行 */
  const setPmError = (name, text) => {
    const field = document.querySelector('#publishForm [name="' + name + '"]');
    if (!field) return;
    const wrap = field.closest('.pm-field');
    if (!wrap) return;
    wrap.classList.toggle('is-invalid', !!text);
    if (text) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
    let err = wrap.querySelector('.pm-hint.is-error');
    if (!text) {
      if (err) { err.textContent = ''; err.hidden = true; }
      return;
    }
    if (!err) {
      err = document.createElement('p');
      err.className = 'pm-hint is-error';
      wrap.appendChild(err);
    }
    err.textContent = text;
    err.hidden = false;
  };

  const clearPmErrors = () => {
    document.querySelectorAll('#publishForm .pm-field.is-invalid').forEach((wrap) => {
      wrap.classList.remove('is-invalid');
      const err = wrap.querySelector('.pm-hint.is-error');
      if (err) { err.textContent = ''; err.hidden = true; }
      const input = wrap.querySelector('input, textarea');
      if (input) input.removeAttribute('aria-invalid');
    });
  };
  const closePublish = () => {
    const modal = $('#publishModal');
    if (modal) modal.hidden = true;
    document.body.classList.remove('is-pm-open');
  };

  const openPublish = async (mode) => {
    const modal = $('#publishModal');
    if (!modal) return;
    hidePm();
    clearPmErrors();

    if (!window.BZAuth) { location.href = '/main/account/?next=/main/community/'; return; }
    const st = await window.BZAuth.ready;
    if (!st || !st.session) { location.href = '/main/account/?next=/main/community/'; return; }

    const form = $('#publishForm');
    if (form) form.reset();
    pmCat = 'daily';
    pmMode = mode === 'treehole' ? 'treehole' : 'dynamic';
    pmWhen = 'now';
    pmLink = null;
    $$('.pm-cats .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.cat === 'daily'));
    $$('.pm-mode .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.mode === pmMode));
    $$('.pm-when .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.when === 'now'));
    const at = $('#pmWhenAt');
    if (at) { at.hidden = true; at.value = ''; }
    const modeHint = $('#pmModeHint');
    if (modeHint) {
      modeHint.textContent = pmMode === 'treehole'
        ? '树洞里不显示名字和头像，管理员也只看得到编号。'
        : '实名发在社区动态，过审后出现在列表里。';
    }
    const whenHint = $('#pmWhenHint');
    if (whenHint) whenHint.textContent = '立即投稿会进审核队列；草稿只有自己看得见。';
    const linkHint = $('#pmLinkHint');
    if (linkHint) { linkHint.textContent = '关联后，两边都能看到对方的入口。'; linkHint.classList.remove('ok'); }
    const submitLabel = $('#pmSubmit');
    if (submitLabel) submitLabel.textContent = '提交投稿';
    const thumbs = $('#pmThumbs');
    if (thumbs) { thumbs.innerHTML = ''; thumbs.hidden = true; }
    updatePmPreview();

    const submit = $('#pmSubmit');
    const active = window.BZAuth.isMember();
    if (submit) submit.disabled = !active;
    if (!active) sayPm('这个账号还没激活，先去「账号」页兑换一个邀请码再来。', false);

    modal.hidden = false;
    document.body.classList.add('is-pm-open');
    const title = form && form.elements.title;
    if (title) title.focus();
  };

  document.addEventListener('click', (e) => {
    const pubBtn = e.target.closest('[data-publish]');
    if (pubBtn) {
      e.preventDefault();
      openPublish(pubBtn.dataset.publish === 'treehole' ? 'treehole' : 'dynamic');
      return;
    }
    if (e.target.closest('[data-close]')) {
      closePublish();
      return;
    }
    const chip = e.target.closest('.pm-cats .chip');
    if (chip && chip.dataset.cat) {
      pmCat = chip.dataset.cat;
      $$('.pm-cats .chip[data-cat]').forEach((c) => c.classList.toggle('is-on', c === chip));
      return;
    }
    const modeBtn = e.target.closest('.pm-mode .chip');
    if (modeBtn) {
      pmMode = modeBtn.dataset.mode;
      $$('.pm-mode .chip').forEach((c) => c.classList.toggle('is-on', c === modeBtn));
      const hint = $('#pmModeHint');
      if (hint) {
        hint.textContent = pmMode === 'treehole'
          ? '树洞里不显示名字和头像，管理员也只看得到编号。'
          : '实名发在社区动态，过审后出现在列表里。';
      }
      return;
    }
    const whenBtn = e.target.closest('.pm-when .chip');
    if (whenBtn) {
      pmWhen = whenBtn.dataset.when;
      $$('.pm-when .chip').forEach((c) => c.classList.toggle('is-on', c === whenBtn));
      const at = $('#pmWhenAt');
      const hint = $('#pmWhenHint');
      const submit = $('#pmSubmit');
      if (at) {
        at.hidden = pmWhen !== 'schedule';
        if (pmWhen === 'schedule' && !at.value) {
          const d = new Date(Date.now() + 3600000);
          d.setMinutes(0, 0, 0);
          const pad = (n) => String(n).padStart(2, '0');
          at.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
        }
      }
      if (hint) {
        hint.textContent = pmWhen === 'draft'
          ? '草稿只有自己看得见，随时回来接着写。'
          : pmWhen === 'schedule'
            ? '到点自动出现在列表里，不用守着。'
            : '立即投稿会进审核队列；草稿只有自己看得见。';
      }
      if (submit) submit.textContent = pmWhen === 'draft' ? '存草稿' : pmWhen === 'schedule' ? '定时发布' : '提交投稿';
    }
  });

  /* 正文预览：边写边看，图片也能在这儿露出来 */
  function updatePmPreview() {
    const ta = document.querySelector('#publishForm textarea[name="body"]');
    const box = $('#pmPreview');
    if (!ta || !box) return;
    const src = ta.value.trim();
    box.innerHTML = src ? md.html(src) : '';
    box.dataset.empty = src ? '' : '正文预览会出现在这里，图片也会显示出来';
  }

  /* 封面上传 */
  const pmUploadBtn = $('#pmUpload');
  const pmFile = $('#pmFile');
  if (pmUploadBtn && pmFile) {
    pmUploadBtn.addEventListener('click', () => {
      pmFile.value = '';
      pmFile.click();
    });
    pmFile.addEventListener('change', async () => {
      const f = pmFile.files && pmFile.files[0];
      if (!f) return;
      const cover = $('input[name="cover_url"]');
      if (!cover) return;
      const st = window.BZAuth ? await window.BZAuth.ready : null;
      if (!st || !st.session || !window.BZUpload) {
        sayPm('先登录才能上传图片。', false);
        return;
      }
      const old = pmUploadBtn.textContent;
      pmUploadBtn.disabled = true;
      pmUploadBtn.textContent = '上传中…';
      try {
        const { url } = await window.BZUpload.upload(st.client, f);
        cover.value = url;
        sayPm('封面已上传', true);
      } catch (err) {
        sayPm(window.BZUpload.hint(err), false);
      }
      pmUploadBtn.disabled = false;
      pmUploadBtn.textContent = old;
    });
  }

  /* 正文插图：进正文的图走 markdown，发出来是排版好的大图 */
  const pmImgBtn = $('#pmImg');
  const pmBodyFile = $('#pmBodyFile');
  if (pmImgBtn && pmBodyFile) {
    pmImgBtn.addEventListener('click', () => {
      pmBodyFile.value = '';
      pmBodyFile.click();
    });
    pmBodyFile.addEventListener('change', async () => {
      const files = Array.from(pmBodyFile.files || []);
      if (!files.length) return;
      const ta = document.querySelector('#publishForm textarea[name="body"]');
      const thumbs = $('#pmThumbs');
      if (!ta) return;
      const st = window.BZAuth ? await window.BZAuth.ready : null;
      if (!st || !st.session || !window.BZUpload) {
        sayPm('先登录才能上传图片。', false);
        return;
      }
      const old = pmImgBtn.textContent;
      pmImgBtn.disabled = true;
      for (let n = 0; n < files.length; n++) {
        pmImgBtn.textContent = files.length > 1 ? `上传 ${n + 1}/${files.length}…` : '上传中…';
        try {
          const { url, name } = await window.BZUpload.upload(st.client, files[n]);
          const alt = String(name || '').replace(/\.[^.]+$/, '') || '图片';
          const snippet = `\n\n![${alt}](${url})\n\n`;
          const at = ta.selectionStart || ta.value.length;
          ta.value = ta.value.slice(0, at) + snippet + ta.value.slice(at);
          ta.selectionStart = ta.selectionEnd = at + snippet.length;
          if (thumbs) {
            thumbs.hidden = false;
            const im = document.createElement('img');
            im.src = url;
            im.alt = alt;
            thumbs.appendChild(im);
          }
          updatePmPreview();
        } catch (err) {
          sayPm(window.BZUpload.hint(err), false);
          break;
        }
      }
      pmImgBtn.disabled = false;
      pmImgBtn.textContent = old;
    });
  }

  document.addEventListener('input', (e) => {
    if (e.target.matches('#publishForm textarea[name="body"]')) updatePmPreview();
    // 改了哪一格就把那一格的红字收掉，别一直挂着
    const named = e.target.closest('#publishForm [name]');
    if (named) setPmError(named.name, '');
  });

  /* ---------- 互链：粘贴站内链接，认出对象并把标题取回来 ---------- */

  const linkTitle = async (found) => {
    try {
      if (found.kind === 'work') {
        const rows = await api('works', 'select=title&id=eq.' + encodeURIComponent(found.ref) + '&limit=1');
        return (rows[0] && rows[0].title) || '';
      }
      if (found.kind === 'projection') {
        const rows = await api('projections', 'select=title&id=eq.' + encodeURIComponent(found.ref) + '&limit=1');
        return (rows[0] && rows[0].title) || '';
      }
      if (found.kind === 'post') {
        const rows = await api('posts', 'select=title&id=eq.' + encodeURIComponent(found.ref) + '&limit=1');
        return (rows[0] && rows[0].title) || '';
      }
      if (found.kind === 'article') {
        const rows = await api('articles', 'select=title&slug=eq.' + encodeURIComponent(found.ref) + '&limit=1');
        return (rows[0] && rows[0].title) || '';
      }
    } catch (e) { /* 读不到就用标识兜底 */ }
    return '';
  };

  const pmLinkInput = document.querySelector('#publishForm input[name="link_url"]');
  if (pmLinkInput) {
    let linkTimer = 0;
    pmLinkInput.addEventListener('input', () => {
      clearTimeout(linkTimer);
      const hint = $('#pmLinkHint');
      const raw = pmLinkInput.value.trim();
      const reset = (text) => {
        pmLink = null;
        if (hint) { hint.textContent = text; hint.classList.remove('ok'); }
      };
      if (!raw) { reset('关联后，两边都能看到对方的入口。'); return; }
      const found = parseLink(raw);
      if (!found) { reset('认不出这个链接，贴站内的作品 / 投影 / 帖子页地址。'); return; }
      if (hint) hint.textContent = '正在找这个对象…';
      linkTimer = setTimeout(async () => {
        const title = await linkTitle(found);
        pmLink = { kind: found.kind, ref: found.ref, title };
        if (hint) {
          hint.textContent = '已关联：' + (LINK_KIND[found.kind] || '') + ' · ' + (title || found.ref);
          hint.classList.add('ok');
        }
      }, 380);
    });
  }

  const pubForm = $('#publishForm');
  if (pubForm) {
    pubForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;  // await 之前先拿到，事件结束后 currentTarget 会变 null
      const st = window.BZAuth ? await window.BZAuth.ready : null;
      if (!st || !st.session) {
        location.href = '/main/account/?next=/main/community/';
        return;
      }
      if (!window.BZAuth.isMember()) {
        sayPm('账号还没激活，不能投稿。', false);
        return;
      }

      const title = form.elements.title.value.trim();
      const body = form.elements.body.value.trim();
      const cover = form.elements.cover_url.value.trim();
      const linkRaw = (form.elements.link_url && form.elements.link_url.value || '').trim();
      if (!title) { setPmError('title', '标题不能空着。'); form.elements.title.focus(); return; }
      if (!body && pmWhen !== 'draft') { setPmError('body', '正文不能空着。'); form.elements.body.focus(); return; }

      // 发布时机：立即 → 进审核；草稿 → 只有自己看得见；定时 → 存着，到点翻牌
      let status = 'pending';
      let publishAt = null;
      if (pmWhen === 'draft') {
        status = 'draft';
      } else if (pmWhen === 'schedule') {
        const at = $('#pmWhenAt');
        const d = at && at.value ? new Date(at.value) : null;
        if (!d || Number.isNaN(d.getTime())) { setPmError('publish_at', '先选一个发布时间。'); return; }
        if (d.getTime() < Date.now() + 60000) { setPmError('publish_at', '定时发布至少要比现在晚一分钟。'); return; }
        status = 'scheduled';
        publishAt = d.toISOString();
      }

      // 互链：输入框里还有字但没解析出对象，先当场补一次
      let link = pmLink;
      if (!link && linkRaw) {
        const found = parseLink(linkRaw);
        if (!found) { setPmError('link_url', '这个链接认不出来，换一个或者清空。'); return; }
        link = { kind: found.kind, ref: found.ref, title: await linkTitle(found) };
      }

      const btn = $('#pmSubmit');
      btn.disabled = true;
      btn.classList.add('is-busy');

      const payload = {
        title,
        body,
        category: pmCat,
        cover_url: cover || null,
        author_id: st.session.user.id,
        author_name: (st.profile && st.profile.nickname) || '成员',
        status,
        is_anonymous: pmMode === 'treehole',
        publish_at: publishAt,
        link_kind: link ? link.kind : null,
        link_ref: link ? link.ref : null,
        link_title: link ? (link.title || link.ref) : null,
      };

      let res = await st.client.from('posts').insert(payload);
      let degraded = false;
      // 没跑 phase18：新列不存在，退回老字段再试一次，至少能把内容发出去
      if (res.error && (payload.is_anonymous || publishAt || link)) {
        degraded = true;
        res = await st.client.from('posts').insert({
          title,
          body,
          category: pmCat,
          cover_url: cover || null,
          author_id: st.session.user.id,
          author_name: (st.profile && st.profile.nickname) || '成员',
          status: 'pending',
        });
      }

      btn.disabled = false;
      btn.classList.remove('is-busy');

      if (res.error) {
        sayPm('没提交成功：' + res.error.message, false);
        return;
      }
      sayPm(degraded
        ? '已提交（数据库还没升级，匿名 / 定时 / 互链这次没生效）。'
        : pmWhen === 'draft'
          ? '已存草稿，左栏「我的最近动态」里能接着改。'
          : pmWhen === 'schedule'
            ? '已排期，到点自动出现在列表里。'
            : pmMode === 'treehole'
              ? '已投进树洞，过审后匿名出现。'
              : '已提交，等管理员过审就会出现在动态里。', true);
      form.reset();
      pmCat = 'daily';
      pmMode = 'dynamic';
      pmWhen = 'now';
      pmLink = null;
      $$('.pm-cats .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.cat === 'daily'));
      $$('.pm-mode .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.mode === 'dynamic'));
      $$('.pm-when .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.when === 'now'));
      const atBox = $('#pmWhenAt');
      if (atBox) { atBox.hidden = true; atBox.value = ''; }
      const thumbs = $('#pmThumbs');
      if (thumbs) { thumbs.innerHTML = ''; thumbs.hidden = true; }
      updatePmPreview();
      syncMyCard();
      setTimeout(closePublish, 1600);
    });
  }

  const start = () => run().catch(() => { /* 静默退回静态内容 */ }).finally(() => {
    // 数据层中途出错也要揭开遮罩，不能让页面一直空着
    if (document.documentElement.classList.contains('cms-ready')) return;
    document.documentElement.classList.add('cms-ready');
    document.dispatchEvent(new CustomEvent('bz:ready'));
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
