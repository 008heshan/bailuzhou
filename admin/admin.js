/* ============================================================
   白鹭洲 · 后台逻辑
   一个配置驱动的 CRUD 界面：加板块只需要往 COLLECTIONS 里加一项，
   不用碰下面的渲染代码。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  /* ---------- 面板切换 ---------- */

  const PANELS = ['boot', 'setup', 'login', 'denied', 'app'];
  const panel = (id) => {
    PANELS.forEach((p) => { $('#' + p).hidden = p !== id; });
  };

  /* ---------- 下拉选项 ---------- */

  const OPT_STATUS = [
    { v: 'published', l: '已发布' },
    { v: 'pending', l: '待审核' },
    { v: 'draft', l: '草稿' },
  ];
  const OPT_SECTION = [
    { v: 'member', l: '成员' },
    { v: 'core', l: '管理层' },
    { v: 'thanks', l: '特别鸣谢' },
    { v: 'alumni', l: '老朋友' },
  ];
  const OPT_KIND = [
    { v: 'notice', l: '公告' },
    { v: 'retro', l: '复盘' },
    { v: 'method', l: '方法' },
    { v: 'note', l: '随笔' },
  ];
  const OPT_POST_CAT = [
    { v: 'daily', l: '日常' },
    { v: 'build', l: '建筑' },
    { v: 'land', l: '景观' },
    { v: 'explore', l: '探索' },
    { v: 'create', l: '创作' },
  ];
  const OPT_WORK_CAT = [
    { v: 'build', l: '建筑' },
    { v: 'land', l: '景观' },
    { v: 'event', l: '活动' },
  ];

  /* ---------- 板块配置 ---------- */

  const COLLECTIONS = [
    {
      key: 'posts',
      label: '社区帖子',
      table: 'posts',
      titleField: 'title',
      desc: '社区页「动态」里的卡片。存草稿就先别发布。',
      order: { col: 'created_at', asc: false },
      fields: [
        { k: 'title', label: '标题', type: 'text', span: 2, required: true },
        { k: 'body', label: '正文', type: 'textarea', span: 2, rows: 6 },
        { k: 'author_name', label: '作者', type: 'text', placeholder: '成员 A' },
        { k: 'author_group', label: '分组', type: 'text', placeholder: '设计组' },
        { k: 'category', label: '分类', type: 'select', options: OPT_POST_CAT },
        { k: 'pinned', label: '置顶', type: 'switch' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
        { k: 'cover_url', label: '封面图', type: 'image', span: 2, placeholder: '留空就没有图', help: '显示在社区动态卡片里，横图好看。' },
      ],
    },
    {
      key: 'articles',
      label: '文章',
      table: 'articles',
      titleField: 'title',
      desc: '社区页「文章」里的长内容，原来博客那批。',
      order: { col: 'published_on', asc: false },
      fields: [
        { k: 'title', label: '标题', type: 'text', span: 2, required: true },
        { k: 'slug', label: '地址名', type: 'text', span: 2, placeholder: '英文或数字，用短横线，例如 riverbank-retro' },
        { k: 'excerpt', label: '摘要', type: 'textarea', span: 2, rows: 3, placeholder: '列表里显示的这一两句话' },
        { k: 'body', label: '正文', type: 'markdown', span: 2, rows: 16 },
        { k: 'kind', label: '类型', type: 'select', options: OPT_KIND },
        { k: 'published_on', label: '发布日期', type: 'date' },
        { k: 'author_name', label: '作者', type: 'text' },
        { k: 'author_group', label: '分组', type: 'text', placeholder: '设计组' },
        { k: 'read_minutes', label: '阅读时长（分钟）', type: 'number' },
        { k: 'pinned', label: '置顶', type: 'switch' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
      ],
    },
    {
      key: 'members',
      label: '成员',
      table: 'members',
      titleField: 'name',
      desc: '成员页的卡片。按「分组」落到对应的那一段，排序数字越小越靠前。',
      order: { col: 'sort', asc: true },
      fields: [
        { k: 'section', label: '分组', type: 'select', options: OPT_SECTION },
        { k: 'name', label: '名字', type: 'text', required: true },
        { k: 'initial', label: '头像里的字', type: 'text', placeholder: '一个字，留空取名字第一个字' },
        { k: 'group_name', label: '角色 / 分组', type: 'text', placeholder: '管理层填「总负责」，成员填「设计组」' },
        { k: 'tags', label: '标签', type: 'text', placeholder: '管理层填职责（逗号分隔），特别鸣谢填类型' },
        { k: 'since', label: '时间', type: 'text', placeholder: '成员「2024.03」，老朋友「2021–2022」' },
        { k: 'mc_id', label: '正版 ID', type: 'text', span: 2, placeholder: '例如 Notch（UUID 也行），填了前台就取皮肤头像' },
        { k: 'note', label: '一句话介绍', type: 'textarea', span: 2, rows: 3, placeholder: '管理层=职责说明，鸣谢=为什么谢，老朋友=去向' },
        { k: 'avatar_url', label: '头像图片', type: 'image', span: 2, help: '填了正版 ID 会自动取皮肤头像；这里上传的图优先。都留空就显示名字里的那个字。' },
        { k: 'sort', label: '排序', type: 'number' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
      ],
    },
    {
      key: 'works',
      label: '成果',
      table: 'works',
      titleField: 'title',
      desc: '成果页的工程条目。',
      order: { col: 'sort', asc: true },
      fields: [
        { k: 'title', label: '标题', type: 'text', required: true },
        { k: 'category', label: '分类', type: 'select', options: OPT_WORK_CAT },
        { k: 'glyph', label: '封面上的字', type: 'text', placeholder: '一个汉字，例如 洲' },
        { k: 'year', label: '年份', type: 'text', placeholder: '2025' },
        { k: 'description', label: '描述', type: 'textarea', span: 2, rows: 4 },
        { k: 'cover_url', label: '封面图地址', type: 'text', span: 2 },
        { k: 'link', label: '详情链接', type: 'text', span: 2, placeholder: '留空就只是个条目' },
        { k: 'sort', label: '排序', type: 'number' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
      ],
    },
    {
      key: 'events',
      label: '活动',
      table: 'events',
      titleField: 'title',
      desc: '活动页的列表。',
      order: { col: 'sort', asc: true },
      fields: [
        { k: 'title', label: '标题', type: 'text', required: true },
        { k: 'event_date', label: '日期', type: 'text', placeholder: '12.28 或 2026.12.28' },
        { k: 'place', label: '地点', type: 'text' },
        { k: 'description', label: '说明', type: 'textarea', span: 2, rows: 4 },
        { k: 'sort', label: '排序', type: 'number' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
      ],
    },
    {
      key: 'history_items',
      label: '历史',
      table: 'history_items',
      titleField: 'title',
      desc: '历史页的时间线。',
      order: { col: 'sort', asc: true },
      fields: [
        { k: 'year', label: '年份', type: 'text', required: true, placeholder: '2024' },
        { k: 'title', label: '标题', type: 'text', required: true },
        { k: 'description', label: '说明', type: 'textarea', span: 2, rows: 4 },
        { k: 'sort', label: '排序', type: 'number' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
      ],
    },
    {
      key: 'settings',
      label: '站点文案',
      table: 'settings',
      special: 'settings',
      desc: '首页和页脚上那几段固定的字。',
    },
  ];

  /* ---------- 未配置 ---------- */

  if (!cfg.url || !cfg.anonKey) {
    panel('setup');
    return;
  }

  const sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  });

  /* ---------- 状态 ---------- */

  let currentKey = 'posts';
  let editingId = null;
  let cache = {};

  const statusbar = (() => {
    const el = document.createElement('div');
    el.className = 'statusbar';
    document.body.appendChild(el);
    let timer = 0;
    return (text) => {
      el.textContent = text;
      el.classList.add('on');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('on'), 2200);
    };
  })();

  /* ---------- 登录 ---------- */

  const loginMsg = $('#loginMsg');
  const say = (text, ok) => {
    loginMsg.textContent = text;
    loginMsg.classList.toggle('ok', !!ok);
    loginMsg.hidden = false;
  };

  $('#loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#loginBtn');
    btn.disabled = true;
    btn.textContent = '登录中…';
    const { error } = await sb.auth.signInWithPassword({
      email: $('#email').value.trim(),
      password: $('#pwd').value,
    });
    btn.disabled = false;
    btn.textContent = '进入后台';
    if (error) {
      say('登录没成功：' + (error.message === 'Invalid login credentials'
        ? '邮箱或密码不对'
        : error.message));
      return;
    }
    loginMsg.hidden = true;
    start();
  });

  const signOut = async () => {
    await sb.auth.signOut();
    panel('login');
    $('#pwd').value = '';
  };
  $('#logout').addEventListener('click', signOut);
  $('#logoutDenied').addEventListener('click', signOut);

  /* ---------- 启动 ---------- */

  async function start() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
      panel('login');
      return;
    }
    const { data: adminRow, error } = await sb
      .from('admins').select('user_id').eq('user_id', session.user.id).maybeSingle();
    if (error) {
      panel('login');
      say('连不上数据库：' + error.message);
      return;
    }
    if (!adminRow) {
      $('#uidBox').textContent = session.user.id;
      panel('denied');
      return;
    }
    panel('app');
    if (!$$('#sideNav button').length) renderNav();
    loadCounts();
    open(currentKey);
  }

  /* ---------- 侧栏 ---------- */

  function renderNav() {
    $('#sideNav').innerHTML = COLLECTIONS.map((c) =>
      `<button type="button" data-key="${c.key}">${esc(c.label)}<em data-count="${c.key}"></em></button>`
    ).join('');
    $$('#sideNav button').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.key === currentKey) return;
        open(btn.dataset.key);
      });
    });
  }

  const markNav = (key) => {
    $$('#sideNav button').forEach((b) => b.classList.toggle('is-on', b.dataset.key === key));
  };

  const collOf = (key) => COLLECTIONS.find((c) => c.key === key);

  /* 侧栏数量：进来就全部拉一遍，不用点开才显示 */
  async function loadCounts() {
    await Promise.all(
      COLLECTIONS.filter((c) => !c.special).map(async (c) => {
        const { count } = await sb
          .from(c.table)
          .select('*', { count: 'exact', head: true });
        const el = document.querySelector(`[data-count="${c.key}"]`);
        if (el) el.textContent = count == null ? '' : String(count);
      })
    );
  }

  /* ---------- 打开板块 ---------- */

  async function open(key) {
    currentKey = key;
    editingId = null;
    markNav(key);
    const c = collOf(key);
    $('#viewTitle').textContent = c.label;
    $('#viewSub').textContent = c.desc || '';
    $('#newBtn').hidden = c.special === 'settings';
    if (c.special === 'settings') {
      renderSettings();
    } else {
      await renderList(c);
    }
  }

  /* ---------- 列表 ---------- */

  async function renderList(c) {
    $('#view').innerHTML = '<p class="muted">读取中…</p>';
    const q = sb.from(c.table).select('*');
    if (c.order) q.order(c.order.col, { ascending: c.order.asc });
    const { data, error } = await q;
    if (error) {
      $('#view').innerHTML = `<div class="empty">读取出错：${esc(error.message)}</div>`;
      return;
    }
    cache[c.table] = data;
    const badge = $(`[data-count="${c.key}"]`);
    if (badge) badge.textContent = data.length ? String(data.length) : '';

    if (!data.length) {
      $('#view').innerHTML = `<div class="empty">还没有内容。点右上角「＋ 新建」写第一条。</div>`;
      return;
    }

    const rows = data.map((row) => {
      const title = row[c.titleField] || '（未命名）';
      const sub = row.excerpt || row.description || row.note || row.body || '';
      const when = row.updated_at ? row.updated_at.slice(0, 10) : '';
      const live = row.status === 'published';
      return `<div class="row" data-id="${row.id}">
        <div class="t"><b>${esc(title)}</b><small>${esc(String(sub).slice(0, 70))}</small></div>
        <button class="pill ${live ? 'on' : ''}" data-toggle="${row.id}" type="button">${live ? '已发布' : '草稿'}</button>
        <span class="when">${esc(when)}</span>
        <div class="ops">
          <button data-edit="${row.id}" type="button">编辑</button>
          <button class="del" data-del="${row.id}" type="button">删除</button>
        </div>
      </div>`;
    }).join('');

    $('#view').innerHTML = `<div class="rows">${rows}</div>`;

    $$('[data-edit]', $('#view')).forEach((b) => b.addEventListener('click', () => {
      const row = data.find((r) => r.id === b.dataset.edit);
      if (row) renderForm(c, row);
    }));

    $$('[data-del]', $('#view')).forEach((b) => b.addEventListener('click', async () => {
      const row = data.find((r) => r.id === b.dataset.del);
      if (!row) return;
      if (!confirm(`删除「${row[c.titleField] || '这一条'}」？删了不能恢复。`)) return;
      const { error } = await sb.from(c.table).delete().eq('id', row.id);
      if (error) return statusbar('删除失败：' + error.message);
      statusbar('已删除');
      loadCounts();
      renderList(c);
    }));

    $$('[data-toggle]', $('#view')).forEach((b) => b.addEventListener('click', async () => {
      const row = data.find((r) => r.id === b.dataset.toggle);
      if (!row) return;
      const next = row.status === 'published' ? 'draft' : 'published';
      const { error } = await sb.from(c.table).update({ status: next }).eq('id', row.id);
      if (error) return statusbar('改不动：' + error.message);
      statusbar(next === 'published' ? '已发布' : '已存为草稿');
      loadCounts();
      renderList(c);
    }));
  }

  /* ---------- 正文：轻量 markdown 渲染（预览用） ---------- */

  const mdInline = (t) => {
    let s = esc(t);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1">');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
    return s;
  };

  const md = (src) => {
    const lines = String(src || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let para = [];
    let inList = false;

    const flushPara = () => {
      if (para.length) {
        out.push('<p>' + mdInline(para.join(' ')) + '</p>');
        para = [];
      }
    };
    const closeList = () => {
      if (inList) { out.push('</ul>'); inList = false; }
    };

    lines.forEach((raw) => {
      const line = raw.trim();
      if (!line) { flushPara(); closeList(); return; }

      const h = /^#{1,3}\s+(.*)$/.exec(line);
      if (h) {
        flushPara(); closeList();
        out.push('<h2>' + mdInline(h[1]) + '</h2>');
        return;
      }
      const fig = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(line);
      if (fig) {
        flushPara(); closeList();
        out.push('<figure><img src="' + esc(fig[2]) + '" alt="' + esc(fig[1]) + '">'
          + (fig[1] ? '<figcaption>' + esc(fig[1]) + '</figcaption>' : '') + '</figure>');
        return;
      }
      const q = /^>\s?(.*)$/.exec(line);
      if (q) {
        flushPara(); closeList();
        out.push('<blockquote>' + mdInline(q[1]) + '</blockquote>');
        return;
      }
      const li = /^[-*]\s+(.*)$/.exec(line);
      if (li) {
        flushPara();
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push('<li>' + mdInline(li[1]) + '</li>');
        return;
      }
      para.push(line);
    });

    flushPara();
    closeList();
    return out.join('');
  };

  /* ---------- 图片上传 ---------- */
  /* 逻辑在 assets/upload.js 的 window.BZUpload 里，后台和前台投稿共用 */
  const uploadImage = (file) => window.BZUpload.upload(sb, file);
  const uploadHint = (err) => window.BZUpload.hint(err);

  function bindEditor() {
    const ed = document.querySelector('.editor');
    if (!ed) return;
    const ta = ed.querySelector('textarea');
    const pv = ed.querySelector('.ed-preview');
    const count = ed.querySelector('.ed-count');
    const fileInput = ed.querySelector('.ed-file');
    const upTag = ed.querySelector('.ed-up');
    if (!ta || !pv) return;

    const update = () => {
      pv.innerHTML = md(ta.value);
      const n = ta.value.replace(/\s/g, '').length;
      if (count) count.textContent = n ? n + ' 字' : '还没写';
    };

    ta.addEventListener('input', update);
    update();

    const say = (text) => {
      if (!upTag) return;
      upTag.textContent = text || '';
      upTag.style.display = text ? 'inline-flex' : 'none';
    };

    const insert = (text) => {
      const s = ta.selectionStart;
      const e = ta.selectionEnd;
      ta.setRangeText(text, s, e, 'end');
      ta.focus();
      update();
    };

    /* 选文件 / 粘贴 / 拖进来，最后都走这里 */
    const takeFiles = async (files) => {
      const list = Array.from(files || []).filter((f) => f && /^image\//.test(f.type));
      if (!list.length) return;
      let done = 0;
      for (let i = 0; i < list.length; i++) {
        say(list.length > 1 ? `上传中 ${i + 1}/${list.length}…` : '上传中…');
        try {
          const { url, name } = await uploadImage(list[i]);
          const alt = name.replace(/\.[^.]+$/, '');
          insert(`\n\n![${alt}](${url})\n\n`);
          done++;
        } catch (err) {
          say('');
          statusbar(uploadHint(err));
          return;
        }
      }
      say('');
      if (done) statusbar(done > 1 ? `传好 ${done} 张` : '图片已插入');
    };

    ed.querySelectorAll('[data-md]').forEach((b) => {
      b.addEventListener('click', () => {
        const cmd = b.dataset.md;
        const s = ta.selectionStart;
        const e = ta.selectionEnd;
        const sel = ta.value.slice(s, e);
        let insertText = '';
        if (cmd === 'h2') insertText = '## ' + (sel || '小标题');
        else if (cmd === 'bold') insertText = '**' + (sel || '加粗文字') + '**';
        else if (cmd === 'list') {
          insertText = sel
            ? sel.split('\n').map((l) => '- ' + l.replace(/^[-*]\s+/, '')).join('\n')
            : '- 一条';
        } else if (cmd === 'quote') insertText = '> ' + (sel || '引用一句话');
        else if (cmd === 'link') insertText = '[' + (sel || '文字') + '](https://)';
        else if (cmd === 'image') {
          // 有文件框就真的传，没有才退回手动填地址
          if (fileInput) {
            fileInput.value = '';
            fileInput.click();
            return;
          }
          insertText = '![' + (sel || '图片说明') + '](https://)';
        }
        if (!insertText) return;
        ta.setRangeText(insertText, s, e, 'end');
        ta.focus();
        update();
      });
    });

    if (fileInput) {
      fileInput.addEventListener('change', () => takeFiles(fileInput.files));
    }

    ta.addEventListener('paste', (e) => {
      const items = Array.from((e.clipboardData && e.clipboardData.files) || []);
      if (!items.some((f) => /^image\//.test(f.type))) return;
      e.preventDefault();
      takeFiles(items);
    });

    const hasFiles = (e) =>
      !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

    ['dragenter', 'dragover'].forEach((ev) => {
      ta.addEventListener(ev, (e) => {
        if (!hasFiles(e)) return;
        e.preventDefault();
        ed.classList.add('is-drop');
      });
    });
    ['dragleave', 'dragend'].forEach((ev) => {
      ta.addEventListener(ev, () => ed.classList.remove('is-drop'));
    });
    ta.addEventListener('drop', (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      ed.classList.remove('is-drop');
      takeFiles(e.dataTransfer.files);
    });
  }

  /* ---------- 图片字段（封面、头像） ---------- */

  function bindImageFields() {
    $$('[data-imgfield]').forEach((box) => {
      if (box.dataset.bound) return;
      box.dataset.bound = '1';
      const key = box.dataset.imgfield;
      const input = box.querySelector(`input[name="${key}"]`);
      const file = box.querySelector('.imgfile');
      const thumb = box.querySelector('.imgthumb');
      const pic = thumb ? thumb.querySelector('img') : null;
      const pick = box.querySelector('.img-pick');
      const clearBtn = box.querySelector('.img-clear');
      if (!input || !file || !thumb || !pick) return;

      const paint = () => {
        const v = input.value.trim();
        thumb.style.display = v ? 'block' : 'none';
        if (pic) {
          if (v) pic.src = v;
          else pic.removeAttribute('src');
        }
        if (clearBtn) clearBtn.style.display = v ? 'inline' : 'none';
      };
      paint();

      input.addEventListener('input', paint);

      pick.addEventListener('click', () => {
        file.value = '';
        file.click();
      });

      file.addEventListener('change', async () => {
        const f = file.files && file.files[0];
        if (!f) return;
        const label = pick.textContent;
        pick.disabled = true;
        pick.textContent = '上传中…';
        try {
          const { url } = await uploadImage(f);
          input.value = url;
          paint();
          statusbar('图片已上传');
        } catch (err) {
          statusbar(uploadHint(err));
        }
        pick.disabled = false;
        pick.textContent = label;
      });

      if (clearBtn) {
        clearBtn.addEventListener('click', () => {
          input.value = '';
          paint();
          input.focus();
        });
      }
    });
  }

  /* ---------- 表单 ---------- */

  const NEW_DEFAULTS = {
    status: 'published',
    sort: 0,
    pinned: false,
    kind: 'note',
    category: 'build',
  };

  function fieldHtml(f, value) {
    const span = f.span === 2 ? ' span2' : '';
    const val = value == null ? '' : value;
    const head = `<span>${esc(f.label)}${f.required ? ' *' : ''}</span>`;

    if (f.type === 'markdown') {
      return `<div class="editor span2">
        <div class="ed-bar">
          <button type="button" data-md="h2">小标题</button>
          <button type="button" data-md="bold">加粗</button>
          <button type="button" data-md="list">列表</button>
          <button type="button" data-md="quote">引用</button>
          <span class="sep"></span>
          <button type="button" data-md="link">链接</button>
          <button type="button" data-md="image">图片</button>
          <span class="ed-up" style="display:none"></span>
          <input class="ed-file" type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" multiple hidden>
          <span class="ed-count"></span>
        </div>
        <div class="ed-split">
          <textarea name="${f.k}" rows="${f.rows || 16}" placeholder="正文写在这里。段落之间空一行，右边会实时显示排版后的样子。图片可以直接拖进来，或者按 Ctrl+V 贴。">${esc(val)}</textarea>
          <div class="ed-preview" data-empty="右边是排版预览，写什么这里就长什么样"></div>
        </div>
      </div>`;
    }

    if (f.type === 'select') {
      const cur = f.options.find((o) => String(val) === o.v) || f.options[0] || { v: '', l: '' };
      return `<div class="field${span}">
        ${head}
        <div class="sel" data-sel>
          <button class="sel-btn" type="button">
            <span class="sel-label">${esc(cur.l)}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/></svg>
          </button>
          <div class="sel-menu" hidden>
            ${f.options.map((o) => `<button class="sel-opt${o.v === cur.v ? ' is-on' : ''}" data-v="${esc(o.v)}" type="button">${esc(o.l)}<span class="tick">✓</span></button>`).join('')}
          </div>
          <input type="hidden" name="${f.k}" value="${esc(cur.v)}">
        </div>
      </div>`;
    }

    if (f.type === 'image') {
      return `<div class="field span2 imgfield" data-imgfield="${f.k}">
        ${head}
        <div class="imgrow">
          <input type="text" name="${f.k}" value="${esc(val)}" placeholder="${esc(f.placeholder || '粘贴图片地址，或者点右边上传')}">
          <button class="btn-ghost img-pick" type="button">上传</button>
          <button class="img-clear" type="button" style="display:none">清除</button>
        </div>
        <div class="imgthumb" style="display:none"><img alt="" src=""></div>
        <input class="imgfile" type="file" accept="image/*" hidden>
        ${f.help ? `<p class="help">${esc(f.help)}</p>` : ''}
      </div>`;
    }

    if (f.type === 'switch') {
      return `<div class="switch${span}">
        <input type="checkbox" name="${f.k}" id="sw-${f.k}" ${val ? 'checked' : ''}>
        <label for="sw-${f.k}"><span>${esc(f.label)}</span></label>
      </div>`;
    }

    let inner = '';
    if (f.type === 'textarea') {
      inner = `<textarea name="${f.k}" rows="${f.rows || 4}" placeholder="${esc(f.placeholder || '')}">${esc(val)}</textarea>`;
    } else if (f.type === 'number') {
      inner = `<input type="number" name="${f.k}" value="${val === '' ? '' : esc(val)}">`;
    } else if (f.type === 'date') {
      inner = `<input type="date" name="${f.k}" value="${esc(String(val).slice(0, 10))}">`;
    } else {
      inner = `<input type="text" name="${f.k}" value="${esc(val)}" placeholder="${esc(f.placeholder || '')}">`;
    }

    return `<label class="field${span}">${head}${inner}</label>`;
  }

  /* 自绘下拉的交互 */
  function bindSelects() {
    document.querySelectorAll('[data-sel]').forEach((sel) => {
      if (sel.dataset.bound) return;
      sel.dataset.bound = '1';
      const btn = sel.querySelector('.sel-btn');
      const menu = sel.querySelector('.sel-menu');
      const input = sel.querySelector('input[type="hidden"]');
      const label = sel.querySelector('.sel-label');

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        document.querySelectorAll('[data-sel].is-open').forEach((other) => {
          if (other === sel) return;
          other.classList.remove('is-open');
          other.querySelector('.sel-menu').hidden = true;
        });
        const open = menu.hidden;
        menu.hidden = !open;
        sel.classList.toggle('is-open', open);
      });

      sel.querySelectorAll('.sel-opt').forEach((opt) => {
        opt.addEventListener('click', () => {
          input.value = opt.dataset.v;
          label.textContent = opt.firstChild.textContent.trim();
          sel.querySelectorAll('.sel-opt').forEach((x) => x.classList.toggle('is-on', x === opt));
          menu.hidden = true;
          sel.classList.remove('is-open');
        });
      });
    });
  }

  document.addEventListener('click', () => {
    document.querySelectorAll('[data-sel].is-open').forEach((sel) => {
      sel.classList.remove('is-open');
      sel.querySelector('.sel-menu').hidden = true;
    });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    document.querySelectorAll('[data-sel].is-open').forEach((sel) => {
      sel.classList.remove('is-open');
      sel.querySelector('.sel-menu').hidden = true;
    });
  });

  function renderForm(c, row) {
    const isNew = !row;
    const data = row || { ...NEW_DEFAULTS };
    editingId = isNew ? null : row.id;

    $('#viewTitle').textContent = isNew ? `新建${c.label}` : `编辑${c.label}`;
    $('#newBtn').hidden = true;

    const fields = c.fields.map((f) => fieldHtml(f, data[f.k])).join('');

    $('#view').innerHTML = `
      <form class="form" id="editForm">
        <div class="form-grid">${fields}</div>
        <div class="form-actions">
          <button class="btn-primary" type="submit">${isNew ? '创建' : '保存'}</button>
          <button class="btn-ghost" type="button" id="cancelBtn">取消</button>
          <span class="spacer"></span>
          ${isNew ? '' : '<button class="danger" type="button" id="delBtn">删除这一条</button>'}
        </div>
      </form>`;

    bindEditor();
    bindImageFields();
    bindSelects();

    $('#cancelBtn').addEventListener('click', () => open(c.key));

    if (!isNew) {
      $('#delBtn').addEventListener('click', async () => {
        if (!confirm('确定删除？删了不能恢复。')) return;
        const { error } = await sb.from(c.table).delete().eq('id', row.id);
        if (error) return statusbar('删除失败：' + error.message);
        statusbar('已删除');
        open(c.key);
      });
    }

    $('#editForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const payload = {};
      c.fields.forEach((f) => {
        const input = form.elements[f.k];
        if (!input) return;
        if (f.type === 'switch') {
          payload[f.k] = input.checked;
        } else if (f.type === 'number') {
          const n = parseInt(input.value, 10);
          payload[f.k] = Number.isNaN(n) ? 0 : n;
        } else if (f.type === 'date') {
          payload[f.k] = input.value || null;
        } else {
          const v = input.value.trim();
          payload[f.k] = v === '' ? null : v;
        }
      });

      // 必填校验
      const missing = c.fields.find((f) => f.required && !payload[f.k]);
      if (missing) {
        statusbar(`「${missing.label}」不能空着`);
        form.elements[missing.k].focus();
        return;
      }

      // 文章没填地址名，自动给一个
      if (c.table === 'articles' && !payload.slug) {
        payload.slug = 'a-' + Date.now().toString(36);
      }
      if (c.table === 'articles' && payload.published_on == null) {
        payload.published_on = new Date().toISOString().slice(0, 10);
      }

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = '保存中…';

      const res = editingId
        ? await sb.from(c.table).update(payload).eq('id', editingId)
        : await sb.from(c.table).insert(payload);

      btn.disabled = false;
      btn.textContent = isNew ? '创建' : '保存';

      if (res.error) {
        statusbar('保存失败：' + res.error.message);
        return;
      }
      statusbar(isNew ? '已创建' : '已保存');
      loadCounts();
      open(c.key);
    });
  }

  /* ---------- 站点文案 ---------- */

  async function renderSettings() {
    $('#view').innerHTML = '<p class="muted">读取中…</p>';
    const { data, error } = await sb.from('settings').select('*').order('key');
    if (error) {
      $('#view').innerHTML = `<div class="empty">读取出错：${esc(error.message)}</div>`;
      return;
    }

    const block = (row) => {
      const entries = Object.entries(row.value || {}).map(([k, v]) =>
        `<label class="field span2">
          <span>${esc(k)}${row.note ? ` · ${esc(row.note)}` : ''}</span>
          <textarea name="${row.key}__${k}" rows="3">${esc(typeof v === 'string' ? v : JSON.stringify(v))}</textarea>
        </label>`
      ).join('');
      return `<section style="margin-bottom:28px">
        <h2 style="font-family:var(--serif);font-size:16px;font-weight:500;margin-bottom:12px">${esc(row.key)}</h2>
        <div class="form-grid">${entries}</div>
      </section>`;
    };

    $('#view').innerHTML = `
      <form class="form" id="settingsForm">
        ${data.map(block).join('')}
        <div class="form-actions">
          <button class="btn-primary" type="submit">保存文案</button>
        </div>
        <p class="help">字段名是数据库里的键，内容改了前台就跟着变。带换行的地方可以直接换行。</p>
      </form>`;

    $('#settingsForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const grouped = {};
      data.forEach((row) => {
        const next = {};
        Object.keys(row.value || {}).forEach((k) => {
          const input = form.elements[`${row.key}__${k}`];
          if (input) next[k] = input.value;
        });
        grouped[row.key] = next;
      });

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = '保存中…';

      let failed = null;
      for (const [key, value] of Object.entries(grouped)) {
        const { error } = await sb.from('settings').update({ value }).eq('key', key);
        if (error) { failed = error; break; }
      }

      btn.disabled = false;
      btn.textContent = '保存文案';
      statusbar(failed ? '保存失败：' + failed.message : '文案已更新');
    });
  }

  /* ---------- 新建按钮 ---------- */

  $('#newBtn').addEventListener('click', () => {
    const c = collOf(currentKey);
    if (!c || c.special) return;
    renderForm(c, null);
  });

  /* ---------- 会话变化 ---------- */

  sb.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') panel('login');
  });

  /* ---------- 启动 ---------- */

  start().catch((err) => {
    panel('login');
    say('启动失败：' + err.message);
  });
})();
