/* ============================================================
   白鹭洲 · 岛民主页
   一个地址 /main/u/?id=<uuid>，展示昵称、皮肤头像和公开投影。
   没有任何后端写入，只读。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  const API = String(cfg.url || '').replace(/\/+$/, '');
  const KEY = String(cfg.anonKey || '');
  const uid = (() => {
    try { return new URLSearchParams(location.search).get('id') || ''; } catch (e) { return ''; }
  })();

  const $ = (sel) => document.querySelector(sel);
  const esc = (value) => String(value == null ? '' : value)
    .replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  const fmt = (n) => Number(n || 0).toLocaleString('zh-CN');
  const coverSrc = (path) => API + '/storage/v1/object/public/projection-covers/'
    + String(path).split('/').map(encodeURIComponent).join('/');

  const fail = (message) => {
    $('#uName').textContent = '没找到这位岛民';
    $('#uMeta').textContent = message;
    $('#uCount').textContent = '—';
  };

  if (!API || !KEY) {
    fail('后端还没连上，稍后再试。');
    return;
  }
  if (!uid || !/^[0-9a-f-]{36}$/i.test(uid)) {
    fail('链接里缺少岛民编号，从投影的作者名字点进来试试。');
    return;
  }

  const rest = (path) => fetch(API + '/rest/v1/' + path, {
    headers: { apikey: KEY, Authorization: 'Bearer ' + KEY, Accept: 'application/json' },
  }).then((res) => {
    if (!res.ok) throw new Error('HTTP ' + res.status);
    return res.json();
  });

  const paintAvatar = (mcId, fallback) => {
    const holder = $('#uAvatar');
    if (!holder) return;
    const id = String(mcId || '').trim();
    if (id && window.BZSkin && window.BZSkin.imgHtml) {
      holder.innerHTML = window.BZSkin.imgHtml(id, fallback);
      holder.classList.add('has-skin');
    } else {
      holder.textContent = fallback;
    }
  };

  const paintProjects = (rows) => {
    const grid = $('#uGrid');
    const empty = $('#uEmpty');
    $('#uCount').textContent = rows.length ? rows.length + ' 个投影' : '0 个投影';
    if (!rows.length) {
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    const fragment = document.createDocumentFragment();
    for (const row of rows) {
      const card = document.createElement('a');
      card.className = 'u-card';
      card.href = '/main/projection/?p=' + encodeURIComponent(row.id);

      const thumb = document.createElement('span');
      thumb.className = 'u-thumb' + (row.cover_path ? ' has-cover' : '');
      if (row.cover_path) {
        const img = document.createElement('img');
        img.src = coverSrc(row.cover_path);
        img.alt = '';
        img.loading = 'lazy';
        img.addEventListener('error', () => {
          thumb.classList.remove('has-cover');
          img.remove();
          thumb.innerHTML = CUBE;
        });
        thumb.appendChild(img);
      } else {
        thumb.innerHTML = CUBE;
      }

      const title = document.createElement('b');
      title.textContent = row.title || row.file_name || '未命名投影';
      const meta = document.createElement('span');
      const size = [row.dim_x, row.dim_y, row.dim_z].every((v) => v > 0)
        ? row.dim_x + '×' + row.dim_y + '×' + row.dim_z : '';
      meta.textContent = [
        size,
        row.blocks ? fmt(row.blocks) + ' 方块' : '',
        (row.tags && row.tags.length) ? row.tags.map((t) => '#' + t).join(' ') : '',
      ].filter(Boolean).join(' · ');

      card.append(thumb, title, meta);
      fragment.appendChild(card);
    }
    grid.appendChild(fragment);
  };

  const CUBE = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2.8 20.2 7v10L12 21.2 3.8 17V7L12 2.8Z"/><path d="M3.8 7 12 11.2 20.2 7M12 11.2v10"/></svg>';

  const boot = async () => {
    let profile = null;
    try {
      const rows = await rest('profiles?select=*&id=eq.' + encodeURIComponent(uid) + '&limit=1');
      profile = rows && rows[0] ? rows[0] : null;
    } catch (e) { /* 资料读不到也继续看投影 */ }

    const name = (profile && (profile.nickname || profile.display_name)) || '岛民';
    document.title = name + ' · 白鹭洲';
    $('#uName').textContent = name;

    let member = null;
    try {
      const rows = await rest('members?select=mc_id,nickname,section&user_id=eq.'
        + encodeURIComponent(uid) + '&limit=1');
      member = rows && rows[0] ? rows[0] : null;
    } catch (e) { /* 没关联成员也无所谓 */ }

    const mcId = (member && member.mc_id) || (profile && profile.mc_id) || '';
    paintAvatar(mcId, String(name).trim().slice(0, 1) || '·');

    const joined = profile && (profile.created_at || profile.joined_at);
    const when = joined ? new Date(joined) : null;
    $('#uMeta').textContent = [
      mcId ? '游戏 ID ' + mcId : '',
      when && !Number.isNaN(when.getTime())
        ? '加入于 ' + when.getFullYear() + ' 年 ' + (when.getMonth() + 1) + ' 月' : '',
    ].filter(Boolean).join(' · ') || '白鹭洲岛民';

    try {
      const rows = await rest('projections?select=*&user_id=eq.' + encodeURIComponent(uid)
        + '&status=eq.published&order=created_at.desc&limit=60');
      paintProjects(rows || []);
    } catch (e) {
      $('#uCount').textContent = '—';
      $('#uEmpty').hidden = false;
      $('#uEmpty').textContent = '投影列表暂时读不出来，稍后刷新再试。';
    }
  };

  boot();
})();
