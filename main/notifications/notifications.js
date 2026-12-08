/* ============================================================
   通知页
   登录后读取自己的通知；没登录就给登录入口。
   phase9.sql 没跑时，表不存在，页面只说明一句，不报错。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  const listEl = document.getElementById('noticeList');
  const readAllBtn = document.getElementById('readAll');
  const tabs = Array.from(document.querySelectorAll('[data-nfilter]'));
  const unreadBadge = document.querySelector('[data-nunread]');

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const ago = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const min = Math.floor((Date.now() - d.getTime()) / 60000);
    if (min < 1) return '刚刚';
    if (min < 60) return min + ' 分钟前';
    const h = Math.floor(min / 60);
    if (h < 24) return h + ' 小时前';
    const days = Math.floor(h / 24);
    if (days === 1) return '昨天';
    if (days < 30) return days + ' 天前';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' +
      String(d.getDate()).padStart(2, '0');
  };

  const ICONS = {
    like: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 20s-7-4.4-7-9a4 4 0 017-2.6A4 4 0 0119 11c0 4.6-7 9-7 9z" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    comment: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 12a7 7 0 01-7 7H8l-4 3v-8a7 7 0 017-7h2a7 7 0 017 7z" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    review: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 4h14v16l-7-4-7 4V4z" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    invite: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="9" cy="8" r="3.2"/><path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5" stroke-linecap="round"/><path d="M18 7v6M15 10h6" stroke-linecap="round"/></svg>',
    event: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16" stroke-linecap="round"/></svg>',
    event_reminder: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M18 9a6 6 0 10-12 0c0 5-2 6-2 6h16s-2-1-2-6" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 19a2.2 2.2 0 004 0" stroke-linecap="round"/></svg>',
    badge: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="9" r="5"/><path d="M8.5 13.5L7 21l5-2.6L17 21l-1.5-7.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    system: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8.5"/><path d="M12 8v4.5M12 16h.01" stroke-linecap="round"/></svg>',
  };

  let rows = [];
  let filter = 'all';
  let client = null;
  let me = null;

  const emptyHtml = (text, link) => `<div class="notice-empty">
      <b>${esc(text)}</b>
      ${link ? `<a class="btn btn-ghost" href="${esc(link.href)}">${esc(link.text)} →</a>` : ''}
    </div>`;

  const unreadOf = () => rows.filter((r) => !r.read_at).length;

  const paintBadge = () => {
    const n = unreadOf();
    document.querySelectorAll('[data-nunread]').forEach((el) => {
      el.textContent = n ? String(n) : '';
      el.hidden = !n;
    });
    if (readAllBtn) readAllBtn.disabled = !n;
  };

  const itemHtml = (r) => {
    const unread = !r.read_at;
    const tag = r.href ? 'a' : 'div';
    const cls = `notice-item${unread ? ' is-unread' : ''}`;
    const href = r.href ? ` href="${esc(r.href)}"` : '';
    return `<${tag} class="${cls}"${href} data-nid="${esc(r.id)}">
      <span class="notice-ico is-${esc(r.kind || 'system')}">${ICONS[r.kind] || ICONS.system}</span>
      <span class="notice-main">
        <b>${esc(r.title || '通知')}</b>
        ${r.body ? `<small>${esc(r.body)}</small>` : ''}
      </span>
      <span class="notice-time">${esc(ago(r.created_at))}</span>
      ${unread ? '<i class="notice-dot" aria-label="未读"></i>' : ''}
    </${tag}>`;
  };

  const render = () => {
    paintBadge();
    const shown = filter === 'unread' ? rows.filter((r) => !r.read_at) : rows;
    if (!shown.length) {
      listEl.innerHTML = emptyHtml(
        filter === 'unread' ? '没有未读通知。' : '还没有通知。',
        filter === 'unread' ? null : { href: '/main/community/', text: '去社区看看' }
      );
      return;
    }
    listEl.innerHTML = shown.map(itemHtml).join('');
  };

  const markRead = async (ids) => {
    if (!ids.length || !client || !me) return;
    const now = new Date().toISOString();
    const { error } = await client.from('notifications')
      .update({ read_at: now })
      .in('id', ids)
      .eq('user_id', me);
    if (error) return;
    rows = rows.map((r) => (ids.includes(r.id) ? { ...r, read_at: now } : r));
    window.dispatchEvent(new CustomEvent('bz:notif'));
  };

  const bindList = () => {
    listEl.addEventListener('click', async (e) => {
      const item = e.target.closest('[data-nid]');
      if (!item) return;
      const row = rows.find((r) => r.id === item.dataset.nid);
      if (!row) return;

      // 打开新标签页时别拦，用户自己会看到已读状态
      const newTab = e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1;
      if (!newTab && !row.read_at) {
        e.preventDefault();
        await markRead([row.id]);
        render();
        if (row.href) location.href = row.href;
        return;
      }
      if (!newTab && row.read_at) return; // 让链接正常跳
      if (!row.href) e.preventDefault();
    });
  };

  const load = async () => {
    const now = new Date().toISOString();
    const { data, error } = await client.from('notifications')
      .select('*')
      .eq('user_id', me)
      .lte('deliver_at', now)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) {
      const missing = /relation|does not exist|schema cache/i.test(error.message || '') ||
        String(error.code || '') === '42P01';
      listEl.innerHTML = emptyHtml(
        missing ? '通知功能还没启用。' : '读取通知失败，刷新再试。',
        missing ? null : { href: '/main/notifications/', text: '刷新' }
      );
      if (readAllBtn) readAllBtn.hidden = true;
      return;
    }

    rows = data || [];
    render();
  };

  if (!window.BZAuth) {
    listEl.innerHTML = emptyHtml('脚本没加载成功，刷新试试。');
    return;
  }
  if (!cfg.url || !cfg.anonKey) {
    listEl.innerHTML = emptyHtml('后端还没配置。');
    return;
  }

  tabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      filter = tab.dataset.nfilter;
      tabs.forEach((t) => {
        const on = t === tab;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
      });
      render();
    });
  });

  if (readAllBtn) {
    readAllBtn.addEventListener('click', async () => {
      const ids = rows.filter((r) => !r.read_at).map((r) => r.id);
      if (!ids.length) return;
      readAllBtn.disabled = true;
      await markRead(ids);
      render();
    });
  }

  bindList();

  window.BZAuth.ready.then(async () => {
    const st = window.BZAuth.state;
    if (!st.session || !st.client) {
      listEl.innerHTML = emptyHtml('登录后才会收到通知。', {
        href: '/main/account/?next=' + encodeURIComponent('/main/notifications/'),
        text: '去登录',
      });
      if (readAllBtn) readAllBtn.hidden = true;
      return;
    }
    client = st.client;
    me = st.session.user.id;
    load();
  });
})();
