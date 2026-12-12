/* ============================================================
   单条动态：/p/?id=<uuid>
   正文支持图片、点赞、评论、分享；浏览量在打开时加一（每会话只加一次）。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  const md = window.BZmd || { html: (s) => String(s || ''), esc: (s) => String(s || '') };
  const esc = md.esc;
  const $ = (s) => document.querySelector(s);

  const LABEL_CAT = { daily: '日常', build: '建筑', land: '景观', explore: '探索', create: '创作' };
  const LINK_KIND = { work: '作品', projection: '投影', post: '帖子', article: '文章' };

  /* 互链卡：帖子挂着的那个对象，在正文末尾给一个入口 */
  const linkCard = (p) => {
    const id = encodeURIComponent(String(p.link_ref || ''));
    if (!p.link_kind || !id) return '';
    const KIND = LINK_KIND[p.link_kind];
    if (!KIND) return '';
    const href = p.link_kind === 'work' ? '/main/work/?id=' + id
      : p.link_kind === 'projection' ? '/main/projection/?id=' + id
        : p.link_kind === 'post' ? '/main/p/?id=' + id
          : '/main/a/?slug=' + id;
    return `<a class="topic-link is-large" href="${href}" data-kind="${esc(p.link_kind)}">
      <span class="tl-kind">${KIND}</span>
      <span class="tl-title">${esc(p.link_title || p.link_ref)}</span>
      <span class="tl-go" aria-hidden="true">↗</span>
    </a>`;
  };

  const ago = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const h = Math.floor((Date.now() - d.getTime()) / 3600000);
    if (h < 1) return '刚刚';
    if (h < 24) return h + ' 小时前';
    const days = Math.floor(h / 24);
    if (days === 1) return '昨天';
    if (days < 30) return days + ' 天前';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  };

  const initialOf = (name) => {
    const n = String(name || '').trim();
    const m = /^成员\s*(.+)$/.exec(n);
    return (m ? m[1].charAt(0) : n.charAt(0)) || '·';
  };

  const toast = (text) => (window.BZToast ? window.BZToast(text) : null);

  /* 页面能跑 JS 的抓取器（Google、部分 IM）也能拿到对的标题；
     微信那种只读 HTML 的，看到的是页面里写死的通用文案。 */
  const setMeta = (sel, val) => {
    const el = document.querySelector(sel);
    if (el && val) el.setAttribute('content', val);
  };

  const api = async (table, query) => {
    const res = await fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/' + table + '?' + query, {
      headers: { apikey: cfg.anonKey, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(table + ' ' + res.status);
    return res.json();
  };

  const PROFILES = {};
  const avatarOf = (userId, fallbackName) => {
    const pf = userId ? PROFILES[userId] : null;
    const name = (pf && pf.nickname) || fallbackName || '匿名';
    const pic = (pf && pf.avatar_url) || '';
    const initial = initialOf(name);
    return {
      id: userId || '',
      name,
      has: !!pic,
      html: pic
        ? `<img src="${esc(pic)}" alt="" data-fallback="${esc(initial)}">`
        : esc(initial),
    };
  };

  const fail = (text) => {
    // 404 的时候点赞条和评论框都没有意义，一起收掉
    const bar = $('#topicBar');
    if (bar) bar.hidden = true;
    const cmt = $('#comments');
    if (cmt) cmt.hidden = true;
    $('#kicker').textContent = '404';
    $('#title').textContent = '找不到这条动态';
    $('#byline').innerHTML = '';
    // 返回入口顶端已经有一个，这里不再放第二个（一页一个功能只留一个按钮）
    $('#body').innerHTML = `<p>${esc(text)}</p>`;
  };

  const id = new URLSearchParams(location.search).get('id');
  if (!id) return fail('地址里没带动态编号。');
  if (!cfg.url || !cfg.anonKey) return fail('后端还没配置。');

  let post = null;
  let myLiked = false;

  /* ---------- 读取 ---------- */

  async function load() {
    const rows = await api('posts', 'select=*&id=eq.' + encodeURIComponent(id));
    if (!rows.length) return fail('这条可能还在审核，或者已经被删了。');
    post = rows[0];

    try {
      const ps = await api('public_profiles', 'select=id,nickname,avatar_url');
      ps.forEach((p) => { PROFILES[p.id] = p; });
    } catch (e) { /* 视图没建就用帖子里的名字 */ }

    const anon = !!post.is_anonymous;
    const who = avatarOf(post.author_id, post.author_name);
    const cat = LABEL_CAT[post.category] || '日常';

    document.title = (post.title || '动态') + ' · 白鹭洲';
    setMeta('meta[property="og:title"]', (post.title || '动态') + ' · 白鹭洲');
    const brief = md.plain(post.body, 90);
    if (brief) {
      setMeta('meta[property="og:description"]', brief);
      setMeta('meta[name="description"]', brief);
    }
    setMeta('meta[property="og:url"]', location.href);
    $('#kicker').textContent = anon
      ? 'COMMUNITY · 树洞'
      : 'COMMUNITY · ' + cat + (post.pinned ? ' · 置顶' : '');
    $('#title').textContent = post.title || '（无标题）';
    const whoName = anon
      ? '树洞<small>匿名</small>'
      : `${esc(who.name)}${post.author_group ? `<small>${esc(post.author_group)}</small>` : ''}`;
    $('#byline').innerHTML = `
      <span class="avatar${anon ? ' is-tree' : who.has ? ' has-skin' : ''}">${anon ? '洞' : who.html}</span>
      ${!anon && who.id && PROFILES[who.id]
        ? `<a class="tb-who" href="/main/islander/?id=${encodeURIComponent(who.id)}">${whoName}</a>`
        : `<span class="tb-who">${whoName}</span>`}
      <span class="tb-time">${esc(ago(post.created_at))}</span>`;

    $('#body').innerHTML = md.html(post.body || '');
    if (post.cover_url) {
      $('#body').insertAdjacentHTML('afterbegin',
        `<figure class="post-cover"><img src="${esc(post.cover_url)}" alt="" style="view-transition-name: post-cover-${esc(id)}"></figure>`);
    }
    const lc = linkCard(post);
    if (lc) $('#body').insertAdjacentHTML('beforeend', lc);

    $('#topicBar').hidden = false;
    $('#likeNum').textContent = post.likes || 0;
    $('#viewNum').textContent = (post.views || 0) + ' 次浏览';

    bumpView();
    bindActions();
    await refreshLikes();
    await loadComments();
  }

  /* 浏览量：每会话只加一次，避免刷新狂刷 */
  function bumpView() {
    const key = 'bz:view:' + id;
    let seen = false;
    try { seen = !!sessionStorage.getItem(key); } catch (e) { /* 隐私模式 */ }
    if (seen) return;
    try { sessionStorage.setItem(key, '1'); } catch (e) { /* 忽略 */ }

    const n = (post.views || 0) + 1;
    $('#viewNum').textContent = n + ' 次浏览';
    fetch('/api/view', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id }),
    }).catch(() => { /* 没跑 phase3.sql 就只是数字不加 */ });
  }

  /* ---------- 点赞 / 分享 ---------- */

  async function refreshLikes() {
    if (!window.BZAuth) return;
    const st = await window.BZAuth.ready;
    const btn = $('#likeBtn');
    if (!st || !st.session) return;
    try {
      const rows = await api('likes', 'select=post_id&post_id=eq.' + encodeURIComponent(id) +
        '&user_id=eq.' + st.session.user.id);
      myLiked = rows.length > 0;
      btn.setAttribute('aria-pressed', String(myLiked));
      btn.classList.toggle('is-on', myLiked);
    } catch (e) { /* 读不到就当没点过 */ }
  }

  function bindActions() {
    const btn = $('#likeBtn');
    if (btn) {
      btn.addEventListener('click', async () => {
        if (!window.BZAuth) return;
        const st = window.BZAuth.state;
        if (!st.session) {
          location.href = '/main/account/?next=' + encodeURIComponent(location.pathname + location.search);
          return;
        }
        if (!window.BZAuth.isMember()) {
          toast('先兑换邀请码才能点赞');
          setTimeout(() => { location.href = '/main/account/'; }, 900);
          return;
        }
        const num = $('#likeNum');
        const cur = parseInt(num.textContent, 10) || 0;
        btn.disabled = true;
        const q = myLiked
          ? st.client.from('likes').delete().eq('post_id', id).eq('user_id', st.session.user.id)
          : st.client.from('likes').insert({ post_id: id, user_id: st.session.user.id });
        const { error } = await q;
        btn.disabled = false;
        if (error) { toast('没点上：' + error.message); return; }
        myLiked = !myLiked;
        btn.setAttribute('aria-pressed', String(myLiked));
        btn.classList.toggle('is-on', myLiked);
        num.textContent = Math.max(0, cur + (myLiked ? 1 : -1));
        if (myLiked) {
          btn.animate(
            [{ transform: 'scale(1)' }, { transform: 'scale(1.14)', offset: 0.4 }, { transform: 'scale(1)' }],
            { duration: 320, easing: 'cubic-bezier(0.2,0.7,0.3,1)' }
          );
        }
      });
    }

    const share = $('#shareBtn');
    if (share) {
      share.addEventListener('click', async () => {
        const url = location.href;
        if (navigator.share) {
          try { await navigator.share({ title: document.title, url }); return; } catch (e) { /* 取消 */ }
        }
        try {
          await navigator.clipboard.writeText(url);
          toast('链接已复制');
        } catch (e) {
          window.prompt('复制这个链接：', url);
        }
      });
    }
  }

  /* ---------- 评论 ---------- */

  const cmtHtml = (c) => {
    const who = avatarOf(c.user_id, c.author_name);
    const me = window.BZAuth && window.BZAuth.state.session &&
      window.BZAuth.state.session.user.id === c.user_id;
    return `<div class="cmt-item" data-cid="${esc(c.id)}">
      <span class="avatar${who.has ? ' has-skin' : ''}">${who.html}</span>
      <div class="cmt-main">
        <div class="cmt-top">
          ${who.id && PROFILES[who.id]
            ? `<a class="cmt-who" href="/main/islander/?id=${encodeURIComponent(who.id)}">${esc(who.name)}</a>`
            : `<b>${esc(who.name)}</b>`}
          <span class="when">${esc(ago(c.created_at))}</span>
          ${me ? '<button class="cmt-del" type="button" data-del-cmt="' + esc(c.id) + '">删除</button>' : ''}
        </div>
        <p>${esc(c.body)}</p>
      </div>
    </div>`;
  };

  async function loadComments() {
    const list = $('#cmtList');
    if (!list) return;
    let rows = [];
    try {
      rows = await api('comments', 'select=*&post_id=eq.' + encodeURIComponent(id) + '&order=created_at.asc');
    } catch (e) { /* 读不到就空着 */ }
    $('#cmtCount').textContent = rows.length;
    list.innerHTML = rows.length
      ? rows.map(cmtHtml).join('')
      : '<p class="cmt-empty">还没有人说话。第一条归你。</p>';

    list.querySelectorAll('[data-del-cmt]').forEach((b) => {
      b.addEventListener('click', async () => {
        if (!window.BZAuth) return;
        if (!confirm('删掉这条评论？')) return;
        const { error } = await window.BZAuth.state.client
          .from('comments').delete().eq('id', b.dataset.delCmt);
        if (error) { toast('删不掉：' + error.message); return; }
        toast('已删除');
        loadComments();
      });
    });
  }

  async function setupCommentForm() {
    const form = $('#cmtForm');
    const meBox = $('#cmtMe');
    const hint = $('#cmtHint');
    const submit = $('#cmtSubmit');
    if (!form || !meBox) return;

    if (!window.BZAuth) {
      form.hidden = true;
      return;
    }
    const st = await window.BZAuth.ready;
    if (!st || !st.session) {
      meBox.innerHTML = '<span>想评论？<a href="/main/account/?next=' +
        esc(encodeURIComponent(location.pathname + location.search)) + '">先登录</a></span>';
      form.querySelector('textarea').disabled = true;
      submit.disabled = true;
      hint.textContent = '';
      return;
    }

    const who = avatarOf(st.session.user.id, st.profile && st.profile.nickname);
    meBox.innerHTML = `<span class="avatar${who.has ? ' has-skin' : ''}">${who.html}</span><span>${esc(who.name)}</span>`;

    if (!window.BZAuth.isMember()) {
      form.querySelector('textarea').disabled = true;
      submit.disabled = true;
      hint.innerHTML = '账号还没激活，<a href="/main/account/">去兑换邀请码</a>';
      return;
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const ta = form.querySelector('textarea');
      const body = ta.value.trim();
      if (!body) { hint.textContent = '写点什么再发。'; return; }
      submit.disabled = true;
      submit.textContent = '发送中…';
      const { error } = await st.client.from('comments').insert({
        post_id: id,
        user_id: st.session.user.id,
        author_name: (st.profile && st.profile.nickname) || '成员',
        body,
        status: 'visible',
      });
      submit.disabled = false;
      submit.textContent = '发表评论';
      if (error) { hint.textContent = '没发出去：' + error.message; return; }
      ta.value = '';
      hint.textContent = '';
      toast('评论已发出');
      loadComments();
    });
  }

  load().then(setupCommentForm).catch((e) => fail('读取失败：' + e.message));
})();
