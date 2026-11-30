/* ============================================================
   白鹭洲 · 后台逻辑
   配置驱动的 CRUD：加板块只需要往 COLLECTIONS 里加一项。
   全站文案在 SETTINGS_SCHEMA 里描述，站点文案板块自动生成编辑器。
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
      desc: '社区页「动态」里的卡片。成员投稿进来是待审核，在概览或这里点状态通过。',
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
  ];

  /* ---------- 全站文案的结构描述 ----------
     站点文案板块按这份 schema 生成中文编辑器，不用碰裸 JSON。
     字段类型：text 单行 / area 多行 / lines 一行一条的字符串数组 /
              list 可增删排序的对象数组 / json 高级（整段 JSON） */

  const KV = [{ k: 'k', label: '名目' }, { k: 'v', label: '内容' }];

  const SETTINGS_SCHEMA = [
    {
      key: 'site', label: '站点信息',
      fields: [
        { k: 'name', label: '站点名', type: 'text' },
        { k: 'tagline', label: '一句话介绍', type: 'text' },
        { k: 'org', label: '组织说明', type: 'text' },
      ],
    },
    {
      key: 'footer', label: '页脚（全站共用）',
      fields: [
        { k: 'note', label: '介绍语', type: 'area' },
        { k: 'copyright', label: '版权行（© 2026 后面那段）', type: 'text' },
        { k: 'hosting', label: '托管行', type: 'text' },
      ],
    },
    {
      key: 'home', label: '首页',
      fields: [
        { k: 'kicker', label: '首屏小字', type: 'text' },
        { k: 'scroll_label', label: '首屏「向下」两个字', type: 'text' },
        { k: 'recruit_label', label: '首屏右下的招募提示', type: 'text' },
        { k: 'lead', label: '开篇大字（可写 <br> 换行）', type: 'area' },
        { k: 'body', label: '开篇正文', type: 'area' },
        { k: 'entries', label: '中间三个入口', type: 'list', item: [
          { k: 'n', label: '序号' }, { k: 'title', label: '标题' },
          { k: 'desc', label: '说明', wide: true }, { k: 'href', label: '链接地址' },
        ] },
        { k: 'facts', label: '底部一览（隶属 / 分组 / 成立 / 招募）', type: 'list', item: KV },
      ],
    },
    {
      key: 'about', label: '关于页',
      fields: [
        { k: 'kicker', label: '眉题', type: 'text' },
        { k: 'title', label: '大标题（可写 <br> 换行）', type: 'area' },
        { k: 'lede', label: '副题', type: 'area' },
        { k: 'meta', label: '首屏信息行', type: 'list', item: KV },
        { k: 'overview', label: '一览板块', type: 'group', fields: [
          { k: 'label', label: '眉题', type: 'text' },
          { k: 'title', label: '标题（可写 <br>）', type: 'area' },
          { k: 'desc', label: '说明', type: 'area' },
          { k: 'list', label: '能力清单', type: 'list', item: KV },
          { k: 'badges', label: '徽章（一行一个）', type: 'lines' },
        ] },
        { k: 'doing', label: '「正在做」板块', type: 'group', fields: [
          { k: 'label', label: '眉题', type: 'text' },
          { k: 'title', label: '标题', type: 'text' },
          { k: 'desc', label: '说明', type: 'area' },
          { k: 'link', label: '链接文字', type: 'text' },
        ] },
        { k: 'groups', label: '「分组」板块', type: 'group', fields: [
          { k: 'label', label: '眉题', type: 'text' },
          { k: 'title', label: '标题', type: 'text' },
          { k: 'desc', label: '说明', type: 'area' },
          { k: 'link', label: '链接文字', type: 'text' },
        ] },
        { k: 'relation', label: '「关系」板块', type: 'group', fields: [
          { k: 'label', label: '眉题', type: 'text' },
          { k: 'title', label: '标题', type: 'text' },
          { k: 'desc', label: '说明', type: 'area' },
        ] },
        { k: 'rule', label: '「准则」板块', type: 'group', fields: [
          { k: 'label', label: '眉题', type: 'text' },
          { k: 'title', label: '标题', type: 'text' },
          { k: 'desc', label: '说明', type: 'area' },
        ] },
        { k: 'chapters', label: '四个章节（高级：整段 JSON）', type: 'json' },
      ],
    },
    {
      key: 'join', label: '加入页',
      fields: [
        { k: 'kicker', label: '眉题', type: 'text' },
        { k: 'title', label: '大标题', type: 'text' },
        { k: 'lede', label: '副题', type: 'area' },
        { k: 'steps', label: '四步流程', type: 'list', item: [
          { k: 'no', label: '序号' }, { k: 'title', label: '标题' },
          { k: 'desc', label: '说明', wide: true },
        ] },
        { k: 'apply', label: '报名卡', type: 'group', fields: [
          { k: 'label', label: '眉题', type: 'text' },
          { k: 'title', label: '标题', type: 'text' },
          { k: 'desc', label: '说明', type: 'area' },
          { k: 'btn', label: '按钮文字', type: 'text' },
          { k: 'href', label: '按钮链接', type: 'text' },
          { k: 'meta', label: '备注（一行一条）', type: 'lines' },
        ] },
        { k: 'faq_title', label: 'FAQ 标题', type: 'text' },
        { k: 'faq', label: '常见问题', type: 'list', item: [
          { k: 'q', label: '问题', wide: true }, { k: 'a', label: '答案', wide: true, area: true },
        ] },
      ],
    },
    {
      key: 'community', label: '社区页',
      fields: [
        { k: 'kicker', label: '眉题', type: 'text' },
        { k: 'title', label: '大标题', type: 'text' },
        { k: 'lede', label: '副题', type: 'area' },
        { k: 'mine_note', label: '左栏「我的社区」提示', type: 'area' },
        { k: 'feed_hint', label: '左栏动态占位', type: 'text' },
        { k: 'daily', label: '今日小事', type: 'group', fields: [
          { k: 'label', label: '卡片标题', type: 'text' },
          { k: 'name', label: '这件事', type: 'area' },
          { k: 'left', label: '左下角（进度文字）', type: 'text' },
          { k: 'right', label: '右下角（剩余时间）', type: 'text' },
          { k: 'progress', label: '进度（0–100 的数字）', type: 'text' },
        ] },
        { k: 'recruiting', label: '正在征集', type: 'group', fields: [
          { k: 'label', label: '卡片标题', type: 'text' },
          { k: 'items', label: '征集条目', type: 'list', item: [
            { k: 'title', label: '标题', wide: true },
            { k: 'meta', label: '截止 / 时间' }, { k: 'people', label: '参与情况' },
          ] },
        ] },
        { k: 'hiring', label: '正在找人', type: 'group', fields: [
          { k: 'label', label: '卡片标题', type: 'text' },
          { k: 'items', label: '岗位条目', type: 'list', item: [
            { k: 'group', label: '组名' }, { k: 'note', label: '要求' }, { k: 'count', label: '缺几人' },
          ] },
          { k: 'link', label: '底部链接文字', type: 'text' },
        ] },
        { k: 'ai', label: 'AI 伙伴卡片', type: 'group', fields: [
          { k: 'label', label: '卡片标题', type: 'text' },
          { k: 'name', label: '名字', type: 'text' },
          { k: 'desc', label: '一句话介绍', type: 'text' },
        ] },
        { k: 'hot', label: '今日热议', type: 'group', fields: [
          { k: 'label', label: '卡片标题', type: 'text' },
          { k: 'text', label: '话题', type: 'text' },
          { k: 'meta', label: '备注', type: 'text' },
        ] },
        { k: 'contrib', label: '投稿引导', type: 'group', fields: [
          { k: 'title', label: '标题', type: 'text' },
          { k: 'desc', label: '说明', type: 'area' },
          { k: 'link', label: '链接文字', type: 'text' },
        ] },
      ],
    },
    {
      key: 'history', label: '历史页首屏',
      fields: [
        { k: 'kicker', label: '眉题', type: 'text' },
        { k: 'title', label: '大标题', type: 'text' },
        { k: 'lede', label: '副题', type: 'area' },
      ],
    },
    {
      key: 'works', label: '成果页首屏',
      fields: [
        { k: 'kicker', label: '眉题', type: 'text' },
        { k: 'title', label: '大标题', type: 'text' },
        { k: 'lede', label: '副题', type: 'area' },
        { k: 'note', label: '工具条备注（条目数后面那句）', type: 'text' },
      ],
    },
    {
      key: 'events', label: '活动页首屏',
      fields: [
        { k: 'kicker', label: '眉题', type: 'text' },
        { k: 'title', label: '大标题', type: 'text' },
        { k: 'lede', label: '副题', type: 'area' },
      ],
    },
    {
      key: 'members', label: '成员页首屏',
      fields: [
        { k: 'kicker', label: '眉题', type: 'text' },
        { k: 'title', label: '大标题', type: 'text' },
        { k: 'lede', label: '副题', type: 'area' },
        { k: 'titles', label: '分组标题（跳转按钮和各段大标题共用）', type: 'group', fields: [
          { k: 'core', label: '第一段', type: 'text' },
          { k: 'team', label: '第二段', type: 'text' },
          { k: 'thanks', label: '第三段', type: 'text' },
          { k: 'alumni', label: '第四段', type: 'text' },
        ] },
        { k: 'count_format', label: '人数写法（{n} 会替换成实际人数）', type: 'group', fields: [
          { k: 'core', label: '第一段计数', type: 'text' },
          { k: 'team', label: '第二段计数', type: 'text' },
          { k: 'thanks', label: '第三段计数', type: 'text' },
          { k: 'alumni', label: '第四段计数', type: 'text' },
        ] },
        { k: 'notes', label: '各分组说明', type: 'group', fields: [
          { k: 'core', label: '管理层', type: 'area' },
          { k: 'team', label: '成员', type: 'area' },
          { k: 'thanks', label: '特别鸣谢', type: 'area' },
          { k: 'alumni', label: '老朋友', type: 'area' },
        ] },
      ],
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

  let currentKey = 'overview';
  let editingId = null;
  let cache = {};
  const COUNTS = {}; // key -> { total, pending }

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
    await loadCounts();
    open(currentKey);
  }

  /* ---------- 侧栏 ---------- */

  function renderNav() {
    const btns = [
      `<button type="button" data-key="overview">概览</button>`,
      ...COLLECTIONS.map((c) =>
        `<button type="button" data-key="${c.key}">${esc(c.label)}<em data-count="${c.key}"></em></button>`),
      `<button type="button" data-key="settings">站点文案</button>`,
    ];
    $('#sideNav').innerHTML = btns.join('');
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

  /* 各板块总数 + 待审核数，侧栏和概览都用 */
  async function loadCounts() {
    await Promise.all(
      COLLECTIONS.map(async (c) => {
        const [total, pend] = await Promise.all([
          sb.from(c.table).select('*', { count: 'exact', head: true }),
          sb.from(c.table).select('*', { count: 'exact', head: true }).eq('status', 'pending'),
        ]);
        COUNTS[c.key] = {
          total: total.count == null ? 0 : total.count,
          pending: pend.count == null ? 0 : pend.count,
        };
      })
    );
    paintCounts();
  }

  function paintCounts() {
    COLLECTIONS.forEach((c) => {
      const el = document.querySelector(`[data-count="${c.key}"]`);
      if (!el) return;
      const { total, pending } = COUNTS[c.key] || { total: 0, pending: 0 };
      if (pending > 0) {
        el.textContent = `${pending} 待审`;
        el.classList.add('warn');
      } else {
        el.textContent = total ? String(total) : '';
        el.classList.remove('warn');
      }
    });
  }

  /* ---------- 打开板块 ---------- */

  async function open(key) {
    currentKey = key;
    editingId = null;
    markNav(key);

    if (key === 'overview') {
      $('#viewTitle').textContent = '概览';
      $('#viewSub').textContent = '待审的稿子、各板块的内容量，都在这一屏。';
      $('#newBtn').hidden = true;
      await renderOverview();
      return;
    }

    const c = collOf(key);
    $('#viewTitle').textContent = key === 'settings' ? '站点文案' : c.label;
    $('#viewSub').textContent = key === 'settings'
      ? '全站页面上那些字都在这里改。存了之后刷新前台就能看到。'
      : (c.desc || '');
    $('#newBtn').hidden = key === 'settings';
    if (key === 'settings') {
      renderSettings();
    } else {
      await renderList(c);
    }
  }

  /* ---------- 概览 ---------- */

  async function renderOverview() {
    $('#view').innerHTML = '<p class="muted">读取中…</p>';
    await loadCounts();

    const cards = COLLECTIONS.map((c) => {
      const { total, pending } = COUNTS[c.key];
      return `<button class="dash-card" type="button" data-open="${c.key}">
        <span class="dc-num">${total}</span>
        <span class="dc-label">${esc(c.label)}</span>
        ${pending > 0 ? `<span class="dc-pend">${pending} 待审</span>` : ''}
      </button>`;
    }).join('');

    // 待审核队列：社区帖子 + 文章
    const [pp, ap] = await Promise.all([
      sb.from('posts').select('id,title,author_name,created_at').eq('status', 'pending').order('created_at', { ascending: true }),
      sb.from('articles').select('id,title,author_name,created_at').eq('status', 'pending').order('created_at', { ascending: true }),
    ]);
    const queue = [
      ...(pp.data || []).map((r) => ({ ...r, table: 'posts', label: '社区帖子' })),
      ...(ap.data || []).map((r) => ({ ...r, table: 'articles', label: '文章' })),
    ];

    const queueHtml = queue.length
      ? queue.map((r) => `<div class="review-row" data-id="${r.id}">
          <div class="t">
            <b>${esc(r.title || '（未命名）')}</b>
            <small>${esc(r.label)}${r.author_name ? ' · ' + esc(r.author_name) : ''}${r.created_at ? ' · ' + r.created_at.slice(0, 10) : ''}</small>
          </div>
          <div class="ops">
            <button class="ok" data-review="${r.table}|${r.id}|published" type="button">通过</button>
            <button data-review="${r.table}|${r.id}|draft" type="button">退稿</button>
            <button data-review-edit="${r.table}|${r.id}" type="button">看看</button>
          </div>
        </div>`).join('')
      : `<div class="review-empty">没有要审的稿子，天下太平。</div>`;

    $('#view').innerHTML = `
      <div class="dash">
        <div class="dash-cards">${cards}</div>
        <section class="dash-box">
          <div class="dash-head"><h2>待审核</h2><span class="dash-sub">成员投稿都在这里排队，通过后前台立即可见</span></div>
          <div class="review-list">${queueHtml}</div>
        </section>
        <section class="dash-box">
          <div class="dash-head"><h2>页面上的字</h2><span class="dash-sub">首页、关于、社区页这些文案在「站点文案」里改</span></div>
          <button class="dash-cta" type="button" data-open="settings">去改站点文案 →</button>
        </section>
      </div>`;

    $$('[data-open]', $('#view')).forEach((b) =>
      b.addEventListener('click', () => open(b.dataset.open)));

    $$('[data-review]', $('#view')).forEach((b) =>
      b.addEventListener('click', async () => {
        const [table, id, next] = b.dataset.review.split('|');
        const { error } = await sb.from(table).update({ status: next }).eq('id', id);
        if (error) return statusbar('没改成：' + error.message);
        statusbar(next === 'published' ? '已通过，前台可见' : '已退回草稿');
        renderOverview();
      }));

    $$('[data-review-edit]', $('#view')).forEach((b) =>
      b.addEventListener('click', () => {
        const [table, id] = b.dataset.reviewEdit.split('|');
        const c = collOf(table);
        const row = cache[table] && cache[table].find((r) => r.id === id);
        if (c && row) { currentKey = table; renderForm(c, row); }
        else open(table);
      }));
  }

  /* ---------- 列表 ---------- */

  const STATUS_LABEL = {
    published: ['已发布', 'on'],
    pending: ['待审核', 'pend'],
    draft: ['草稿', ''],
  };
  const NEXT_STATUS = { pending: 'published', published: 'draft', draft: 'pending' };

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
    if (badge && !badge.classList.contains('warn')) {
      badge.textContent = data.length ? String(data.length) : '';
    }

    if (!data.length) {
      $('#view').innerHTML = `<div class="empty">还没有内容。点右上角「＋ 新建」写第一条。</div>`;
      return;
    }

    const rows = data.map((row) => {
      const title = row[c.titleField] || '（未命名）';
      const sub = row.excerpt || row.description || row.note || row.body || '';
      const when = row.updated_at ? row.updated_at.slice(0, 10) : '';
      const [label, cls] = STATUS_LABEL[row.status] || STATUS_LABEL.draft;
      return `<div class="row" data-id="${row.id}">
        <div class="t"><b>${esc(title)}</b><small>${esc(String(sub).slice(0, 70))}</small></div>
        <button class="pill ${cls}" data-toggle="${row.id}" type="button"
          title="点击切换：待审核 → 已发布 → 草稿">${label}</button>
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
      const next = NEXT_STATUS[row.status] || 'published';
      const { error } = await sb.from(c.table).update({ status: next }).eq('id', row.id);
      if (error) return statusbar('改不动：' + error.message);
      statusbar(next === 'published' ? '已发布，前台可见' : next === 'pending' ? '已转待审核' : '已存为草稿');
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
      const qt = /^>\s?(.*)$/.exec(line);
      if (qt) {
        flushPara(); closeList();
        out.push('<blockquote>' + mdInline(qt[1]) + '</blockquote>');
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

    const sayUp = (text) => {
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
        sayUp(list.length > 1 ? `上传中 ${i + 1}/${list.length}…` : '上传中…');
        try {
          const { url, name } = await uploadImage(list[i]);
          const alt = name.replace(/\.[^.]+$/, '');
          insert(`\n\n![${alt}](${url})\n\n`);
          done++;
        } catch (err) {
          sayUp('');
          statusbar(uploadHint(err));
          return;
        }
      }
      sayUp('');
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
        const isOpen = menu.hidden;
        menu.hidden = !isOpen;
        sel.classList.toggle('is-open', isOpen);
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
          <button class="btn-ghost" type="button" id="cancelBtn">返回列表</button>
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

  /* ---------- 站点文案：按 schema 生成结构化编辑器 ---------- */

  const copyInput = (f, path, value) => {
    const v = value == null ? '' : value;
    if (f.type === 'area') {
      return `<textarea name="${path}" rows="${f.rows || 3}">${esc(v)}</textarea>`;
    }
    if (f.type === 'lines') {
      const lines = Array.isArray(value) ? value.join('\n') : '';
      return `<textarea name="${path}" rows="4" data-lines placeholder="一行一条">${esc(lines)}</textarea>`;
    }
    if (f.type === 'json') {
      const pretty = JSON.stringify(value == null ? {} : value, null, 2);
      return `<textarea name="${path}" rows="14" data-json class="mono">${esc(pretty)}</textarea>`;
    }
    return `<input type="text" name="${path}" value="${esc(v)}">`;
  };

  const copyField = (f, path, value) => {
    /* 嵌套分组：递归渲染子字段，容器带个虚线框好认 */
    if (f.type === 'group') {
      const sub = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
      const body = f.fields.map((sf) => copyField(sf, path + '.' + sf.k, sub[sf.k])).join('');
      return `<div class="field span2 subgroup">
        <span>${esc(f.label)}</span>
        <div class="copy-grid">${body}</div>
      </div>`;
    }
    if (f.type === 'list') {
      const items = Array.isArray(value) ? value : [];
      return `<div class="field span2">
        <span>${esc(f.label)}<em class="f-hint">${items.length} 项</em></span>
        <div class="array" data-array="${path}" data-schema-item="${esc(JSON.stringify(f.item))}">
          <div class="array-items">${items.map((item, i) => arrayItemHtml(f, path, item, i)).join('')}</div>
          <button class="array-add" type="button" data-array-add>＋ 添加一项</button>
        </div>
      </div>`;
    }
    return `<label class="field span2${f.wide ? ' is-wide' : ''}">
      <span>${esc(f.label)}</span>
      ${copyInput(f, path, value)}
    </label>`;
  };

  const arrayItemHtml = (f, path, item, i) => `
    <div class="array-item" data-item>
      <div class="array-item-head">
        <span class="array-no">${i + 1}</span>
        <span class="array-ops">
          <button type="button" data-item-up title="上移">↑</button>
          <button type="button" data-item-down title="下移">↓</button>
          <button type="button" data-item-del title="删除">删除</button>
        </span>
      </div>
      <div class="array-grid">
        ${f.item.map((sf) => `
          <label class="sfield${sf.wide ? ' is-wide' : ''}">
            <span>${esc(sf.label)}</span>
            ${sf.area
              ? `<textarea data-k="${sf.k}" rows="2">${esc(item[sf.k] == null ? '' : item[sf.k])}</textarea>`
              : `<input type="text" data-k="${sf.k}" value="${esc(item[sf.k] == null ? '' : item[sf.k])}">`}
          </label>`).join('')}
      </div>
    </div>`;

  function bindArrayEditors(root) {
    $$('[data-array]', root).forEach((box) => {
      if (box.dataset.bound) return;
      box.dataset.bound = '1';

      box.addEventListener('click', async (e) => {
        const add = e.target.closest('[data-array-add]');
        const del = e.target.closest('[data-item-del]');
        const up = e.target.closest('[data-item-up]');
        const down = e.target.closest('[data-item-down]');
        const items = box.querySelector('.array-items');

        if (add) {
          const schema = JSON.parse(box.dataset.schemaItem || '[]');
          const holder = document.createElement('div');
          holder.innerHTML = arrayItemHtml({ item: schema }, '', {}, 0);
          items.appendChild(holder.firstElementChild);
          paintNos(items);
          return;
        }
        if (del) {
          if (!confirm('删除这一项？保存后才生效。')) return;
          del.closest('[data-item]').remove();
          paintNos(items);
          return;
        }
        if (up) {
          const it = up.closest('[data-item]');
          if (it.previousElementSibling) items.insertBefore(it, it.previousElementSibling);
          paintNos(items);
          return;
        }
        if (down) {
          const it = down.closest('[data-item]');
          if (it.nextElementSibling) items.insertBefore(it.nextElementSibling, it);
          paintNos(items);
          return;
        }
      });
    });
  }

  const paintNos = (items) => {
    Array.from(items.querySelectorAll('[data-item]')).forEach((el, i) => {
      el.querySelector('.array-no').textContent = String(i + 1);
    });
  };

  function renderSettings() {
    $('#view').innerHTML = '<p class="muted">读取中…</p>';
    sb.from('settings').select('*').order('key').then(({ data, error }) => {
      if (error) {
        $('#view').innerHTML = `<div class="empty">读取出错：${esc(error.message)}</div>`;
        return;
      }

      const byKey = {};
      data.forEach((row) => { byKey[row.key] = row.value || {}; });

      const sections = SETTINGS_SCHEMA.map((g) => {
        const val = byKey[g.key];
        if (val === undefined) {
          return `<section class="copy-group">
            <h2>${esc(g.label)}</h2>
            <p class="help">数据库里还没有「${esc(g.key)}」这一组。去 Supabase 跑一遍 supabase/copy.sql 就会出现。</p>
          </section>`;
        }
        const body = g.fields.map((f) => copyField(f, g.key + '.' + f.k, val[f.k])).join('');
        return `<section class="copy-group" data-group="${esc(g.key)}">
          <h2>${esc(g.label)}<em>${esc(g.key)}</em></h2>
          <div class="copy-grid">${body}</div>
        </section>`;
      }).join('');

      const orphan = data
        .filter((row) => !SETTINGS_SCHEMA.some((g) => g.key === row.key))
        .map((row) => `<section class="copy-group">
            <h2>${esc(row.key)}<em>未收录</em></h2>
            <p class="help">这一组文案还没有中文编辑器，可以去数据库直接改，或告诉我们补上。</p>
          </section>`)
        .join('');

      $('#view').innerHTML = `
        <form class="form" id="settingsForm">
          ${sections}${orphan}
          <div class="form-actions sticky">
            <button class="btn-primary" type="submit">保存全部文案</button>
            <span class="help" style="margin:0 0 0 12px">存完刷新前台页面就能看到。</span>
          </div>
        </form>`;

      bindArrayEditors($('#view'));

      $('#settingsForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const btn = form.querySelector('button[type="submit"]');
        btn.disabled = true;
        btn.textContent = '保存中…';

        let failed = null;
        for (const g of SETTINGS_SCHEMA) {
          if (byKey[g.key] === undefined) continue;
          let value;
          try {
            value = collectGroup(form, g, byKey[g.key]);
          } catch (err) {
            failed = err;
            break;
          }
          const { error } = await sb.from('settings').update({ value }).eq('key', g.key);
          if (error) { failed = error; break; }
        }

        btn.disabled = false;
        btn.textContent = '保存全部文案';
        statusbar(failed
          ? '保存失败：' + (failed.message || '有的字段没填对')
          : '文案已更新，刷新前台看看');
      });
    }).catch((err) => {
      $('#view').innerHTML = `<div class="empty">连不上数据库：${esc(err.message)}</div>`;
    });
  }

  /* 从 DOM 把一组文案收回来。任何控件没渲染出来就沿用原值，不让一个字段拖垮整次保存 */
  function collectGroup(form, g, original) {
    const out = {};

    g.fields.forEach((f) => {
      const path = g.key + '.' + f.k;
      if (f.type === 'json') {
        const ta = form.querySelector(`[name="${path}"]`);
        if (!ta) { out[f.k] = original[f.k]; return; }
        try {
          out[f.k] = JSON.parse(ta.value);
        } catch (err) {
          throw new Error(`「${g.label} · ${f.label}」不是合法的 JSON：` + err.message);
        }
        return;
      }
      if (f.type === 'lines') {
        const ta = form.querySelector(`[name="${path}"]`);
        out[f.k] = ta
          ? ta.value.split('\n').map((s) => s.trim()).filter(Boolean)
          : (Array.isArray(original[f.k]) ? original[f.k] : []);
        return;
      }
      if (f.type === 'list') {
        const box = form.querySelector(`[data-array="${path}"]`);
        if (!box) { out[f.k] = Array.isArray(original[f.k]) ? original[f.k] : []; return; }
        out[f.k] = Array.from(box.querySelectorAll('[data-item]')).map((el) => {
          const item = {};
          f.item.forEach((sf) => {
            const input = el.querySelector(`[data-k="${sf.k}"]`);
            item[sf.k] = input ? input.value.trim() : '';
          });
          return item;
        });
        return;
      }
      if (f.type === 'group') {
        out[f.k] = collectGroupFields(form, g.key, f.k, f.fields, original[f.k] || {});
        return;
      }
      const input = form.querySelector(`[name="${path}"]`);
      out[f.k] = input ? input.value : (original[f.k] == null ? '' : original[f.k]);
    });

    return out;
  }

  function collectGroupFields(form, gkey, gfield, fields, original) {
    const out = {};
    fields.forEach((f) => {
      const path = `${gkey}.${gfield}.${f.k}`;
      if (f.type === 'list') {
        const box = form.querySelector(`[data-array="${path}"]`);
        if (!box) { out[f.k] = Array.isArray(original[f.k]) ? original[f.k] : []; return; }
        out[f.k] = Array.from(box.querySelectorAll('[data-item]')).map((el) => {
          const item = {};
          f.item.forEach((sf) => {
            const input = el.querySelector(`[data-k="${sf.k}"]`);
            item[sf.k] = input ? input.value.trim() : '';
          });
          return item;
        });
        return;
      }
      if (f.type === 'lines') {
        const ta = form.querySelector(`[name="${path}"]`);
        out[f.k] = ta
          ? ta.value.split('\n').map((s) => s.trim()).filter(Boolean)
          : (Array.isArray(original[f.k]) ? original[f.k] : []);
        return;
      }
      const input = form.querySelector(`[name="${path}"]`);
      out[f.k] = input ? input.value : (original[f.k] == null ? '' : original[f.k]);
    });
    return out;
  }

  /* ---------- 新建按钮 ---------- */

  $('#newBtn').addEventListener('click', () => {
    if (currentKey === 'settings' || currentKey === 'overview') return;
    const c = collOf(currentKey);
    if (!c) return;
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
