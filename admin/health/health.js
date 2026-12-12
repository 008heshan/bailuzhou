/* ============================================================
   白鹭洲 · 内容体检
   只读检查，不改任何数据：缺封面/缺说明/缺标签、超大文件、
   过期未结束的投票、没人引用的房间上传。
   复用 /admin/ 的登录状态；不是管理员就请回去登录。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  const stage = document.getElementById('stage');
  const grid = document.getElementById('grid');
  const refreshBtn = document.getElementById('refreshBtn');

  if (!cfg.url || !cfg.anonKey || !window.supabase) {
    stage.textContent = '还没连上数据库：先填好 /assets/backend-config.js。';
    return;
  }

  const sb = window.supabase.createClient(cfg.url, cfg.anonKey);
  const fmt = (n) => Number(n || 0).toLocaleString('zh-CN');
  const mb = (n) => (Number(n || 0) / 1024 / 1024).toFixed(1) + ' MB';

  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };

  const card = ({ title, hint, value, tone, items, link }) => {
    const box = el('div', 'card');
    const head = el('h2');
    head.append(el('span', null, title), el('em', null, hint || ''));
    box.appendChild(head);
    box.appendChild(el('div', 'num ' + (tone || ''), value == null ? '—' : fmt(value)));
    if (link) box.appendChild(el('div', 'note', link));
    if (items && items.length) {
      const list = el('ul', 'items');
      items.slice(0, 8).forEach((item) => {
        const li = el('li');
        li.appendChild(el('span', null, item.text));
        if (item.href) {
          const a = el('a', null, '打开');
          a.href = item.href;
          a.target = '_blank';
          a.rel = 'noopener';
          li.appendChild(a);
        }
        list.appendChild(li);
      });
      box.appendChild(list);
    } else if (items) {
      box.appendChild(el('p', 'empty', '这条没有问题。'));
    }
    return box;
  };

  const safe = async (fn, fallback) => {
    try { return await fn(); } catch (e) { return fallback; }
  };

  const load = async () => {
    const { data: sessionData } = await sb.auth.getSession();
    if (!sessionData || !sessionData.session) {
      stage.innerHTML = '还没有登录后台。请先 <a href="/admin/">去 /admin/ 登录</a>，再回来刷新这一页。';
      return;
    }
    const { data: isAdmin, error: adminErr } = await sb.rpc('is_admin');
    if (adminErr || isAdmin !== true) {
      stage.innerHTML = '这个账号没有后台权限。请先 <a href="/admin/">回 /admin/</a> 换一个有权限的账号。';
      return;
    }

    stage.textContent = '正在检查…';
    stage.hidden = false;
    grid.hidden = true;
    grid.textContent = '';

    const [projects, rooms, uploads, items] = await Promise.all([
      safe(() => sb.from('projections').select('*').order('created_at', { ascending: false }).limit(1000)
        .then((r) => { if (r.error) throw r.error; return r.data || []; }), []),
      safe(() => sb.from('projection_rooms').select('*').order('created_at', { ascending: false }).limit(500)
        .then((r) => { if (r.error) throw r.error; return r.data || []; }), []),
      safe(() => sb.from('projection_room_uploads').select('id, room_id, title, file_name, created_at').limit(1000)
        .then((r) => { if (r.error) throw r.error; return r.data || []; }), []),
      safe(() => sb.from('projection_room_items').select('upload_id').not('upload_id', 'is', null).limit(2000)
        .then((r) => { if (r.error) throw r.error; return r.data || []; }), []),
    ]);

    const missingCover = projects.filter((row) => !row.cover_path);
    const missingNote = projects.filter((row) => !String(row.note || '').trim());
    const missingTags = projects.filter((row) => !Array.isArray(row.tags) || !row.tags.length);
    const bigFiles = projects.filter((row) => Number(row.file_size || 0) > 20 * 1024 * 1024);

    const now = Date.now();
    const staleVotes = rooms.filter((row) => row.status === 'open' && !row.votes_closed
      && row.vote_deadline && new Date(row.vote_deadline).getTime() < now);

    const referenced = new Set(items.map((row) => row.upload_id).filter(Boolean));
    const orphanUploads = uploads.filter((row) => !referenced.has(row.id));

    grid.appendChild(card({
      title: '投影缺封面',
      hint: missingCover.length + ' / ' + projects.length,
      value: missingCover.length,
      tone: missingCover.length ? 'warn' : 'ok',
      items: missingCover.map((row) => ({
        text: row.title || row.file_name || '未命名投影',
        href: '/main/projection/?p=' + encodeURIComponent(row.id),
      })),
    }));

    grid.appendChild(card({
      title: '投影缺说明',
      hint: missingNote.length + ' / ' + projects.length,
      value: missingNote.length,
      tone: missingNote.length ? 'warn' : 'ok',
      items: missingNote.map((row) => ({
        text: row.title || row.file_name || '未命名投影',
        href: '/main/projection/?p=' + encodeURIComponent(row.id),
      })),
    }));

    grid.appendChild(card({
      title: '投影缺标签',
      hint: '执行 phase17 后可用',
      value: missingTags.length,
      tone: projects.some((row) => 'tags' in row)
        ? (missingTags.length ? 'warn' : 'ok') : '',
      items: missingTags.slice(0, 8).map((row) => ({
        text: row.title || row.file_name || '未命名投影',
        href: '/main/projection/?p=' + encodeURIComponent(row.id),
      })),
    }));

    grid.appendChild(card({
      title: '偏大的投影文件',
      hint: '超过 20 MB',
      value: bigFiles.length,
      tone: bigFiles.length ? 'warn' : 'ok',
      items: bigFiles.map((row) => ({
        text: (row.title || row.file_name || '未命名投影') + ' · ' + mb(row.file_size),
        href: '/main/projection/?p=' + encodeURIComponent(row.id),
      })),
    }));

    grid.appendChild(card({
      title: '过期但没结束的投票',
      hint: '房间还开着',
      value: staleVotes.length,
      tone: staleVotes.length ? 'bad' : 'ok',
      items: staleVotes.map((row) => ({
        text: row.title || '未命名房间',
        href: '/main/projection/?room=' + encodeURIComponent(row.id),
      })),
    }));

    grid.appendChild(card({
      title: '没人引用的房间上传',
      hint: '占用存储',
      value: orphanUploads.length,
      tone: orphanUploads.length ? 'warn' : 'ok',
      items: orphanUploads.map((row) => ({
        text: (row.title || row.file_name || '未命名上传')
          + ' · ' + (row.created_at ? String(row.created_at).slice(0, 10) : ''),
      })),
    }));

    stage.hidden = true;
    grid.hidden = false;
  };

  refreshBtn.addEventListener('click', load);
  load();
})();
