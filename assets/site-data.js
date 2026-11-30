/* ============================================================
   白鹭洲 · 前台数据层
   渐进增强：页面里原有的静态内容是兜底，这里取到数据后替换掉。
   没配置后端、网络失败、表为空 —— 任何一步出问题都保持静态内容不变。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  if (!cfg.url || !cfg.anonKey) {
    // 没配后端：页面就用兜底内容，立刻揭开遮罩别让人等
    document.documentElement.classList.add('cms-ready');
    return;
  }
  if (!window.fetch) {
    document.documentElement.classList.add('cms-ready');
    return;
  }

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  const LABEL_KIND = { notice: '公告', retro: '复盘', method: '方法', note: '随笔' };
  const LABEL_WORK = { build: '建筑', land: '景观', event: '活动' };

  /* ---------- 全站文案（settings 表，键值化） ----------
     页面 HTML 里的文字是兜底；这里取到 settings 后，
     把带 data-copy="组.字段" 的元素替换成后台的值。
     数组内容用 data-copy-list + data-copy-render 渲染。 */

  const COPY = {}; // key -> value

  const copyGet = (path) => {
    let cur = COPY;
    for (const p of String(path).split('.')) {
      if (cur == null || typeof cur !== 'object') return undefined;
      cur = cur[p];
    }
    return cur;
  };

  /* 数组字段的渲染模板，产出的结构和页面里写死的兜底一致 */
  const LIST_RENDER = {
    'home-entries': (items) => items.map((e) => `<a class="entry" href="${esc(e.href || '#')}" data-reveal>
        <span class="n">${esc(e.n || '')}</span>
        <h2>${esc(e.title || '')}</h2>
        <p>${esc(e.desc || '')}</p>
        <svg class="go" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </a>`).join(''),

    'fact-pairs': (items) => items.map((f) =>
      `<div><span class="k">${esc(f.k)}</span><b>${esc(f.v)}</b></div>`).join(''),

    'about-meta': (items) => items.map((m) =>
      `<span>${esc(m.k)} <b>${esc(m.v)}</b></span>`).join(''),

    'tile-list': (items) => items.map((t) =>
      `<li><span>${esc(t.k)}</span><em>${esc(t.v)}</em></li>`).join(''),

    'badge-list': (items) => items.map((b) =>
      `<span class="badge"><i></i>${esc(b)}</span>`).join(''),

    /* 富文本块：值来自后台管理员，信任 HTML */
    'prose-blocks': (blocks) => blocks.map((b) => {
      if (b.t === 'lead') return `<p class="lead-in">${b.html || ''}</p>`;
      if (b.t === 'quote') return `<div class="pullquote"><p>${b.html || ''}</p></div>`;
      return `<p>${b.html || ''}</p>`;
    }).join(''),

    'roles': (items) => items.map((r) => `<div class="role">
        <span class="n">${esc(r.no || '')}</span>
        <h3>${esc(r.title || '')}</h3>
        <p>${esc(r.desc || '')}</p>
      </div>`).join(''),

    'dl-facts': (items) => items.map((f) =>
      `<div><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join(''),

    'join-steps': (items) => items.map((s) => `<div class="path-step" data-reveal>
        <span class="dot">${esc(s.no || '')}</span>
        <h3>${esc(s.title || '')}</h3>
        <p>${esc(s.desc || '')}</p>
      </div>`).join(''),

    'apply-meta': (items) => items.map((s) => `<span>${esc(s)}</span>`).join(''),

    'faq': (items) => items.map((f) => `<div class="faq-item">
        <button class="faq-q" type="button" aria-expanded="false">
          ${esc(f.q || '')}
          <span class="sign" aria-hidden="true"></span>
        </button>
        <div class="faq-a"><p>${esc(f.a || '')}</p></div>
      </div>`).join(''),

    'recruit-list': (items) => items.map((r) => `<div class="recruit">
        <h4>${esc(r.title || '')}</h4>
        <div class="meta"><span>${esc(r.meta || '')}</span><b>${esc(r.people || '')}</b></div>
      </div>`).join(''),

    'hire-list': (items) => items.map((h) => `<div class="help-row"><div><b>${esc(h.group || '')}</b><small>${esc(h.note || '')}</small></div><span>${esc(h.count || '')}</span></div>`).join(''),
  };

  const reveal = (root) => {
    const els = Array.from(root.querySelectorAll('[data-reveal]'));
    els.forEach((el, i) => el.style.setProperty('--d', i * 45 + 'ms'));
    const show = () => requestAnimationFrame(() =>
      els.forEach((el) => el.classList.add('is-in')));
    // 遮罩没揭开前先别播进场动画，等 cms-ready 一起淡入
    if (document.documentElement.classList.contains('cms-ready')) show();
    else document.addEventListener('bz:ready', show, { once: true });
  };

  function applyCopy() {
    if (!Object.keys(COPY).length) return false;
    let touched = false;

    document.querySelectorAll('[data-copy]').forEach((el) => {
      const v = copyGet(el.dataset.copy);
      // 后台配了这个字段（哪怕清空了）就以后台为准；没配才用页面里的兜底文字
      if (typeof v === 'string') {
        el.innerHTML = v;
        touched = true;
      }
    });

    document.querySelectorAll('[data-copy-progress]').forEach((el) => {
      const v = Number(copyGet(el.dataset.copyProgress));
      if (Number.isFinite(v)) el.style.setProperty('--p', Math.min(Math.max(v, 0), 100) + '%');
    });

    document.querySelectorAll('[data-copy-href]').forEach((el) => {
      const v = copyGet(el.dataset.copyHref);
      if (typeof v === 'string' && v !== '') el.setAttribute('href', v);
    });

    document.querySelectorAll('[data-copy-list]').forEach((el) => {
      const items = copyGet(el.dataset.copyList);
      const fn = LIST_RENDER[el.dataset.copyRender || ''];
      if (!fn || !Array.isArray(items)) return;
      el.innerHTML = fn(items);
      if (!items.length) {
        // 列表被清空时把整张卡片藏起来，别留空壳
        (el.closest('.rail-card, .section, .grp') || el).hidden = true;
      } else {
        reveal(el);
      }
      touched = true;
    });

    return touched;
  }

  /* ---------- 社区页真实统计 ----------
     右栏数字全部来自数据库：帖子数、今日/昨日新帖、参与人数、成员数。
     没取到就保持「—」，不再显示编造的数字。 */

  const setStat = (name, value) => {
    document.querySelectorAll(`[data-stat="${name}"]`).forEach((el) => {
      el.textContent = String(value);
    });
  };

  async function applyStats(feedRows, articleRows) {
    if (!document.querySelector('[data-stat]')) return;

    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const yesterdayStart = dayStart.getTime() - 86400000;
    const ts = (iso) => (iso ? new Date(iso).getTime() : 0);

    setStat('posts', feedRows.length);
    setStat('today', feedRows.filter((r) => ts(r.created_at) >= dayStart.getTime()).length);
    setStat('yesterday', feedRows.filter((r) => {
      const t = ts(r.created_at);
      return t >= yesterdayStart && t < dayStart.getTime();
    }).length);

    if (articleRows) setStat('articles', articleRows.length);

    // 参与过 = 发过帖的人 + 评论过的人（去重）
    const people = new Set();
    feedRows.forEach((r) => { if (r.author_id) people.add(r.author_id); });
    try {
      const comments = await api('comments', 'select=user_id');
      comments.forEach((c) => { if (c.user_id) people.add(c.user_id); });
    } catch (e) { /* 评论读不到就算了 */ }
    setStat('people', people.size);

    try {
      const ms = await api('members', 'select=id&status=eq.published');
      setStat('members', ms.length);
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

  const api = async (table, query) => {
    const res = await fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/' + table + '?' + query, {
      headers: { apikey: cfg.anonKey, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(table + ' ' + res.status);
    return res.json();
  };

  /* ---------- 卡片模板 ---------- */

  /* 头像里的那个字：成员 A → A；李四 → 李 */
  const initialOf = (name) => {
    const n = String(name || '').trim();
    const m = /^成员\s*(.+)$/.exec(n);
    return (m ? m[1].charAt(0) : n.charAt(0)) || '·';
  };

  /* 头像：上传的图 > 正版皮肤 > initial / 名字首字。
     取图和失败回退都在 app.js 的 BZSkin 里。 */
  const avatarHtml = (m) => {
    const initial = m.initial || initialOf(m.name);
    const custom = String(m.avatar_url || '').trim();
    const mcId = String(m.mc_id || '').trim();
    const skin = window.BZSkin;

    if (custom) {
      return `<img src="${esc(custom)}" alt="" loading="lazy" data-fallback="${esc(initial)}">`;
    }
    if (mcId && skin) return skin.imgHtml(mcId, initial);
    return esc(initial);
  };

  const postCard = (p) => {
    const initial = initialOf(p.author_name);
    return `<article class="topic${p.pinned ? ' is-pinned' : ''}" data-cat="${esc(p.category || 'daily')}" data-reveal>
      <div class="topic-head">
        <span class="avatar">${esc(initial)}</span>
        <div class="who">${esc(p.author_name || '匿名')}<small>${esc(p.author_group || '')}</small></div>
        ${p.pinned ? '<span class="tag-pin">置顶</span>' : ''}
        <span class="when">${esc(ago(p.created_at))}</span>
      </div>
      <h2>${esc(p.title)}</h2>
      <p>${esc(p.body || '')}</p>
      ${p.cover_url ? `<div class="topic-img"><img src="${esc(p.cover_url)}" alt="" style="width:100%;height:100%;object-fit:cover"></div>` : ''}
      <div class="topic-actions">
        <button class="act" type="button" data-like="${esc(p.id)}" aria-pressed="false">${ICON.heart}${p.likes || 0}</button>
        <button class="act" type="button">${ICON.chat}${p.comments || 0}</button>
        <button class="act" type="button">${ICON.share}分享</button>
        <button class="act push" type="button">${ICON.eye}${p.views || 0}</button>
      </div>
    </article>`;
  };

  const articleRow = (a) => `<a class="post-row" href="/a/?slug=${esc(a.slug)}" data-type="${esc(a.kind)}" data-reveal>
      <span class="when">${esc(day(a.published_on))}</span>
      <div>
        <div class="badges">${a.pinned ? '<span class="badge-pin">置顶</span>' : ''}<span class="badge-type${a.kind === 'notice' ? ' is-notice' : ''}">${esc(LABEL_KIND[a.kind] || '随笔')}</span></div>
        <h3>${esc(a.title)}</h3>
        <p>${esc(a.excerpt || '')}</p>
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

  const workCard = (w) => `<a class="work" href="${esc(w.link || '#')}" data-cat="${esc(w.category || 'build')}" data-reveal>
      <div class="plate">
        <span class="tag">${esc(LABEL_WORK[w.category] || '建筑')}</span>
        <span class="glyph">${esc(w.glyph || '洲')}</span>
      </div>
      <div class="work-body">
        <h3>${esc(w.title)}</h3>
        <p>${esc(w.description || '')}</p>
        <div class="work-meta"><span>${esc(LABEL_WORK[w.category] || '')}</span><span>${esc(w.year || '')}</span></div>
      </div>
    </a>`;

  /* 人数写法：后台 members.count_format 里的 {n} 替换成数字，没配就用默认 */
  const fmtCount = (key, n, fallback) => {
    const cf = COPY.members && COPY.members.count_format;
    const tpl = cf && typeof cf[key] === 'string' && cf[key] ? cf[key] : fallback;
    return tpl.replace('{n}', String(n));
  };

  const eventState = (d) => {
    const m = /^(\d{4})\.(\d{2})\.(\d{2})/.exec(d || '');
    if (!m) return '<span class="state"></span>';
    const t = new Date(+m[1], +m[2] - 1, +m[3]).getTime();
    return t >= Date.now()
      ? '<span class="state is-live">筹备中</span>'
      : '<span class="state is-past">已结束</span>';
  };

  const eventRow = (e) => `<article class="event" data-reveal>
      <div class="date">${esc(e.event_date || '')}</div>
      <div>
        <h3>${esc(e.title)}</h3>
        <p>${esc(e.description || '')}${e.place ? ' · ' + esc(e.place) : ''}</p>
      </div>
      ${eventState(e.event_date)}
    </article>`;

  const historyRow = (h) => `<article class="town-item" data-reveal>
      <div class="town-year">${esc(h.year)}</div>
      <div class="town-body">
        <h3>${esc(h.title)}</h3>
        <p>${esc(h.description || '')}</p>
      </div>
    </article>`;

  /* ---------- 各页应用 ---------- */

  const swap = (container, html) => {
    if (!container || !html) return false;
    container.innerHTML = html;
    return true;
  };

  async function run() {
    const need = [];
    const feedList = $('#feedList');
    const postList = $('#postList');
    const membersBox = $('.members');
    const coreGrid = $('#coreGrid');
    const thanksList = $('#thanksList');
    const worksGrid = $('#worksGrid');
    const eventsBox = $('.events');
    const townBox = $('.town');

    // 1) 全站文案：跟页面数据并行拉；文案一到就先亮文字，列表等数据到位再亮
    let copyTouched = false;
    const copyLoad = api('settings', 'select=key,value')
      .then((rows) => {
        rows.forEach((r) => { COPY[r.key] = r.value; });
        copyTouched = applyCopy();
      })
      .catch(() => { /* 后端没配 / 网络挂了：文案保持静态 */ })
      .finally(() => {
        // 文字层先揭幕；.cms-wait 的列表容器要等 cms-ready
        document.documentElement.classList.add('cms-copy');
      });

    if (feedList) need.push(api('posts', 'select=*&status=eq.published&order=pinned.desc,created_at.desc'));
    if (postList) need.push(api('articles', 'select=*&status=eq.published&order=pinned.desc,published_on.desc'));
    if (membersBox) need.push(api('members', 'select=*&status=eq.published&order=sort.asc'));
    if (worksGrid) need.push(api('works', 'select=*&status=eq.published&order=sort.asc'));
    if (eventsBox) need.push(api('events', 'select=*&status=eq.published&order=sort.asc'));
    if (townBox) need.push(api('history_items', 'select=*&status=eq.published&order=sort.asc'));

    const results = await Promise.allSettled(need);
    let i = 0;
    const take = () => {
      const r = results[i++];
      return r.status === 'fulfilled' ? r.value : null;
    };

    let touched = false;

    let feedRows = null;
    let articleRows = null;

    if (feedList) {
      const rows = take();
      if (rows && rows.length) {
        feedRows = rows;
        touched = swap(feedList, rows.map(postCard).join('')) || touched;
        reveal(feedList);
      }
    }
    if (postList) {
      const rows = take();
      if (rows && rows.length) {
        articleRows = rows;
        touched = swap(postList, rows.map(articleRow).join('')) || touched;
        reveal(postList);
      }
    }
    if (membersBox) {
      const rows = take();
      if (rows && rows.length) {
        const by = (sec) => rows.filter((r) => r.section === sec);
        const core = by('core');
        const members = by('member');
        const thanks = by('thanks');

        if (core.length) {
          touched = swap(coreGrid, core.map((m, i) => coreCard(m, i === 0)).join('')) || touched;
          reveal(coreGrid);
          const c = $('#coreCount');
          if (c) c.textContent = fmtCount('core', core.length, '{n} 人');
        }
        if (members.length) {
          touched = swap(membersBox, members.map(memberCard).join('')) || touched;
          reveal(membersBox);
          const c = $('#teamCount');
          if (c) c.textContent = fmtCount('team', members.length, '{n} 人 · 还差你');
        }
        if (thanks.length) {
          touched = swap(thanksList, thanks.map(thanksRow).join('')) || touched;
          reveal(thanksList);
          const c = $('#thanksCount');
          if (c) c.textContent = fmtCount('thanks', thanks.length, '{n} 位');
        }
      }
    }
    if (worksGrid) {
      const rows = take();
      if (rows && rows.length) {
        touched = swap(worksGrid, rows.map(workCard).join('')) || touched;
        reveal(worksGrid);
        setStat('works-count', rows.length);
      }
    }
    if (eventsBox) {
      const rows = take();
      if (rows && rows.length) {
        touched = swap(eventsBox, rows.map(eventRow).join('')) || touched;
        reveal(eventsBox);
      }
    }
    if (townBox) {
      const rows = take();
      if (rows && rows.length) {
        touched = swap(townBox, rows.map(historyRow).join('')) || touched;
        reveal(townBox);
      }
    }
    // 文案阶段收尾（通常早就完成了，这里只是兜个底）
    await copyLoad;

    // 数据也就位了：揭开列表遮罩，让内容一起淡入
    document.documentElement.classList.add('cms-ready');
    document.dispatchEvent(new CustomEvent('bz:ready'));

    // 社区页真实统计：数字晚一点填没关系，别挡着页面亮出来
    if (document.querySelector('[data-stat]') && Object.keys(COPY).length) {
      applyStats(feedRows || [], articleRows || []);
    }

    if (copyTouched || touched) document.dispatchEvent(new CustomEvent('bz:render'));
    if (feedList) syncLikes();
    syncMyCard();
  }

  // 登录状态变了（换标签页登录/退出）也同步左栏
  if (window.BZAuth) {
    window.BZAuth.onChange(() => { syncMyCard(); });
  }

  /* ---------- 左栏「我的社区」跟着登录状态变 ---------- */

  async function syncMyCard() {
    if (!window.BZAuth) return;
    const card = document.querySelector('.rail-left .rail-card');
    if (!card) return;
    const st = await window.BZAuth.ready;
    if (!st || !st.session) return; // 没登录就保持静态文案

    const name = (st.profile && st.profile.nickname) || '成员';
    const active = window.BZAuth.isMember();

    let mine = 0;
    let tickets = 0;
    try {
      const rows = await api('posts', 'select=id&author_id=eq.' + st.session.user.id);
      mine = rows.length;
    } catch (e) { /* 没权限就显示 0 */ }
    try {
      const rows = await api('tickets', 'select=id&user_id=eq.' + st.session.user.id);
      tickets = rows.length;
    } catch (e) { /* 同上 */ }

    const note = card.querySelector('.rail-note');
    if (note) {
      note.innerHTML = `你好，<b>${active ? esc(name) : esc(name)}</b>。` +
        (active ? '可以点赞和投稿了。' : '还差一个邀请码才能说话。');
    }

    const acts = card.querySelector('.rail-actions');
    if (acts) {
      acts.innerHTML = active
        ? `<a class="rail-btn is-solid" href="#" data-publish>投稿</a>
           <a class="rail-btn" href="/account/">我的账号</a>`
        : `<a class="rail-btn is-solid" href="/account/">去激活</a>
           <a class="rail-btn" href="/account/">我的账号</a>`;
    }

    const list = card.querySelector('.rail-list');
    if (list) {
      list.innerHTML = `
        <a class="rail-row" href="/account/">我的投稿 <span>${mine}</span></a>
        <a class="rail-row" href="/account/">我的工单 <span>${tickets}</span></a>`;
    }
  }

  /* ---------- 点赞：登录 + 已激活才能点 ---------- */

  const likeText = (btn) => {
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
      location.href = '/account/?next=' + encodeURIComponent(location.pathname);
      return;
    }
    if (!window.BZAuth.isMember()) {
      location.href = '/account/';
      return;
    }

    const id = btn.dataset.like;
    const on = btn.getAttribute('aria-pressed') === 'true';
    const { node, value } = likeText(btn);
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

  /* ---------- 发布动态 ---------- */

  let pmCat = 'daily';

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
  const closePublish = () => {
    const modal = $('#publishModal');
    if (modal) modal.hidden = true;
  };

  const openPublish = async () => {
    const modal = $('#publishModal');
    if (!modal) return;
    hidePm();

    if (!window.BZAuth) { location.href = '/account/?next=/community/'; return; }
    const st = await window.BZAuth.ready;
    if (!st || !st.session) { location.href = '/account/?next=/community/'; return; }

    const form = $('#publishForm');
    if (form) form.reset();
    pmCat = 'daily';
    $$('.pm-cats .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.cat === 'daily'));

    const submit = $('#pmSubmit');
    const active = window.BZAuth.isMember();
    if (submit) submit.disabled = !active;
    if (!active) sayPm('这个账号还没激活，先去「账号」页兑换一个邀请码再来。', false);

    modal.hidden = false;
    const title = form && form.elements.title;
    if (title) title.focus();
  };

  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-publish]')) {
      e.preventDefault();
      openPublish();
      return;
    }
    if (e.target.closest('[data-close]')) {
      closePublish();
      return;
    }
    const chip = e.target.closest('.pm-cats .chip');
    if (chip) {
      pmCat = chip.dataset.cat;
      $$('.pm-cats .chip').forEach((c) => c.classList.toggle('is-on', c === chip));
    }
  });

  /* 封面图：可选，粘贴地址或直接上传 */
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

  const pubForm = $('#publishForm');
  if (pubForm) {
    pubForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;  // await 之前先拿到，事件结束后 currentTarget 会变 null
      const st = window.BZAuth ? await window.BZAuth.ready : null;
      if (!st || !st.session) {
        location.href = '/account/?next=/community/';
        return;
      }
      if (!window.BZAuth.isMember()) {
        sayPm('账号还没激活，不能投稿。', false);
        return;
      }

      const title = form.elements.title.value.trim();
      const body = form.elements.body.value.trim();
      const cover = form.elements.cover_url.value.trim();
      if (!title) { sayPm('标题不能空着。', false); form.elements.title.focus(); return; }
      if (!body) { sayPm('正文不能空着。', false); form.elements.body.focus(); return; }

      const btn = $('#pmSubmit');
      btn.disabled = true;
      btn.textContent = '提交中…';

      const { error } = await st.client.from('posts').insert({
        title,
        body,
        category: pmCat,
        cover_url: cover || null,
        author_id: st.session.user.id,
        author_name: (st.profile && st.profile.nickname) || '成员',
        status: 'pending',
      });

      btn.disabled = false;
      btn.textContent = '提交投稿';

      if (error) {
        sayPm('没提交成功：' + error.message, false);
        return;
      }
      sayPm('已提交，等管理员过审就会出现在动态里。', true);
      form.reset();
      pmCat = 'daily';
      $$('.pm-cats .chip').forEach((c) => c.classList.toggle('is-on', c.dataset.cat === 'daily'));
      setTimeout(closePublish, 1600);
    });
  }

  const start = () => run().catch(() => { /* 静默退回静态内容 */ });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
