/* ============================================================
   白鹭洲 · 后台逻辑
   配置驱动的 CRUD：加板块只需要往 COLLECTIONS 里加一项。
   全站文案在 SETTINGS_SCHEMA 里描述，站点文案板块自动生成编辑器。
   ============================================================ */
(() => {
  'use strict';

  const reportError = (message, stack) => {
    try {
      const payload = JSON.stringify({
        message: String(message || '').slice(0, 500),
        stack: String(stack || '').slice(0, 2000),
        url: location.href,
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/log', new Blob([payload], { type: 'application/json' }));
        return;
      }
      fetch('/api/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch (e) { /* 静默 */ }
  };
  window.addEventListener('error', (e) => {
    if (e && e.message) reportError(e.message, e.error && e.error.stack);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const reason = e && e.reason;
    reportError(
      'unhandledrejection: ' + String((reason && reason.message) || reason || 'unknown'),
      reason && reason.stack
    );
  });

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
  const OPT_APP_STATUS = [
    { v: 'open', l: '待处理' },
    { v: 'doing', l: '沟通中' },
    { v: 'done', l: '已处理' },
    { v: 'archived', l: '已封存' },
  ];
  const OPT_COMMENT_STATUS = [
    { v: 'visible', l: '正常' },
    { v: 'hidden', l: '已隐藏' },
  ];

  /* ---------- 板块配置 ---------- */

  const COLLECTIONS = [
    {
      key: 'posts',
      label: '社区帖子',
      table: 'posts',
      titleField: 'title',
      preview: 'post',
      desc: '社区页「动态」里的卡片。成员投稿进来是待审核，在概览或这里点状态通过。',
      order: { col: 'created_at', asc: false },
      fields: [
        { k: 'title', label: '标题', type: 'text', span: 2, required: true },
        { k: 'body', label: '正文', type: 'markdown', span: 2, rows: 10, help: '右边是实时预览。图片可以直接拖进来、粘贴，或者点工具条上的「图片」。' },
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
      preview: 'article',
      reviewOnly: true,
      noCreate: true,
      desc: '社区页「文章」里的长内容。后台只做审核与删除，不能改正文；需要改稿请让作者处理。',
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
      preview: 'member',
      groupBy: 'section',
      groupOptions: OPT_SECTION,
      desc: '成员页的卡片。列表按「分组」分开排，段内排序数字越小越靠前。',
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
      preview: 'work',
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
      preview: 'event',
      desc: '活动页的列表。',
      order: { col: 'sort', asc: true },
      fields: [
        { k: 'title', label: '标题', type: 'text', required: true },
        { k: 'event_date', label: '日期文字', type: 'text', placeholder: '12.28 或 2026.12.28' },
        { k: 'start_at', label: '开始时间', type: 'datetime', help: '填了前台才能加入日历、发活动提醒；不填只显示上面的日期文字。' },
        { k: 'place', label: '地点', type: 'text' },
        { k: 'capacity', label: '人数上限', type: 'number', help: '0 或留空 = 不限人数；超出上限会自动进候补。' },
        { k: 'description', label: '说明', type: 'textarea', span: 2, rows: 4 },
        { k: 'recap', label: '活动回顾', type: 'textarea', span: 2, rows: 3, help: '结束后写一两句，会显示在活动下面。' },
        { k: 'sort', label: '排序', type: 'number' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
      ],
    },
    {
      key: 'admin_event_rsvps',
      label: '活动报名',
      table: 'admin_event_rsvps',
      titleField: 'nickname',
      noCreate: true,
      noEdit: true,
      noDelete: true,
      noStatus: true,
      pendingStatus: '__none',
      statusLabels: { going: '已报名', waitlist: '候补', cancelled: '已取消' },
      desc: '活动页报名的人。正式名额和候补分开看，后台只读。',
      order: { col: 'created_at', asc: false },
      rowSub: (r) => [
        r.event_title,
        r.event_date,
        r.status === 'going' ? '已报名' : r.status === 'waitlist' ? '候补' : '已取消',
      ].filter(Boolean).join(' · '),
      fields: [
        { k: 'nickname', label: '成员', type: 'readonly' },
        { k: 'event_title', label: '活动', type: 'readonly' },
        { k: 'event_date', label: '日期', type: 'readonly' },
        { k: 'status', label: '状态', type: 'readonly' },
        { k: 'created_at', label: '报名时间', type: 'readonly' },
      ],
    },
    {
      key: 'history_items',
      label: '历史',
      table: 'history_items',
      titleField: 'title',
      preview: 'history',
      desc: '历史页的时间线。加了图之后，前台点图会铺满整屏看。',
      order: { col: 'sort', asc: true },
      fields: [
        { k: 'year', label: '年份', type: 'text', required: true, placeholder: '2024' },
        { k: 'title', label: '标题', type: 'text', required: true },
        { k: 'description', label: '说明', type: 'textarea', span: 2, rows: 4 },
        { k: 'image_url', label: '配图', type: 'image', span: 2, placeholder: '留空就是纯文字条目', help: '建议横图。前台会先显示缩略图，点开是全屏观览。' },
        { k: 'sort', label: '排序', type: 'number' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
      ],
    },
    {
      key: 'machines',
      label: '机器坐标',
      table: 'machines',
      titleField: 'name',
      desc: '前台「更多 → 机器坐标」。坐标原样显示，写成什么格式都行，玩家点一下会复制。',
      order: { col: 'sort', asc: true },
      fields: [
        { k: 'name', label: '机器名', type: 'text', required: true, placeholder: '刷沙机' },
        { k: 'coords', label: '坐标', type: 'text', required: true, span: 2, placeholder: '-3102 69 -99728' },
        { k: 'note', label: '说明（可选）', type: 'textarea', span: 2, rows: 3, placeholder: '包含…、怎么用、注意什么' },
        { k: 'sort', label: '排序', type: 'number' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
      ],
    },
    {
      key: 'election_seats',
      label: '群务选举',
      table: 'election_seats',
      titleField: 'name',
      desc: '每月 1 日换选。名字留空就显示「待定」，方便先占位置；term 留空 = 长期有效，填 2026-12 只在那个月显示。',
      order: { col: 'sort', asc: true },
      rowSub: (r) => [r.seat, r.term].filter(Boolean).join(' · '),
      fields: [
        { k: 'seat', label: '职务', type: 'text', required: true, placeholder: '镇长 / 建筑主管…' },
        { k: 'name', label: '获选人', type: 'text', placeholder: '留空 = 这个位置还空着，前台显示「待定」' },
        { k: 'term', label: '任期', type: 'text', placeholder: '留空=长期；或 2026-12' },
        { k: 'sort', label: '排序', type: 'number' },
        { k: 'status', label: '状态', type: 'select', options: OPT_STATUS },
        { k: 'note', label: '职责 / 备注', type: 'textarea', span: 2, rows: 3 },
      ],
    },
    {
      key: 'comments',
      label: '评论',
      table: 'comments',
      titleField: 'author_name',
      noCreate: true,
      reviewOnly: true,
      pendingStatus: '__none',
      desc: '帖子下面的评论。只做审核与删除，不能改内容；拿不准就先「隐藏」，确定是垃圾就直接删。',
      order: { col: 'created_at', asc: false },
      rowSub: (r) => r.body,
      rowLink: (r) => (r.post_id ? '/main/p/?id=' + r.post_id + '#comments' : ''),
      linkText: '看原帖',
      fields: [
        { k: 'author_name', label: '评论人', type: 'text' },
        { k: 'status', label: '状态', type: 'select', options: OPT_COMMENT_STATUS },
        { k: 'body', label: '内容', type: 'textarea', span: 2, rows: 5, required: true },
        { k: 'post_id', label: '所属帖子 ID', type: 'readonly', span: 2, help: '只是给你对照用，改不了。要看上下文点列表里的「看原帖」。' },
      ],
    },
    {
      key: 'invite_codes',
      label: '邀请码',
      table: 'invite_codes',
      titleField: 'code',
      idField: 'code',
      noStatus: true,
      pendingStatus: '__none',
      desc: '注册后用来激活发言权限的码。新建、停用、改次数都在这里，不用再去 SQL 里建。',
      order: { col: 'created_at', asc: false },
      rowSub: (r) => [r.note, r.active ? '启用' : '停用', `${r.used || 0}/${r.max_uses || 0}`].filter(Boolean).join(' · '),
      fields: [
        { k: 'code', label: '邀请码', type: 'text', span: 2, required: true, placeholder: '例如 BAILUZHOU-2026' },
        { k: 'note', label: '备注', type: 'text', span: 2, placeholder: '给谁的、哪一批' },
        { k: 'max_uses', label: '最大使用次数', type: 'number' },
        { k: 'used', label: '已使用', type: 'number', help: '一般不用手改，兑换时会自动加。' },
        { k: 'active', label: '启用', type: 'switch' },
        { k: 'expires_at', label: '过期日期', type: 'date', help: '留空不过期。' },
      ],
    },
    {
      key: 'admin_logs',
      label: '操作日志',
      table: 'admin_logs',
      titleField: 'action',
      noCreate: true,
      noEdit: true,
      noDelete: true,
      noStatus: true,
      pendingStatus: '__none',
      desc: '审核、删除、封存这些动作留一条记录。只读，不能改也不能删。',
      order: { col: 'created_at', asc: false },
      rowSub: (r) => [r.table_name, r.record_id, r.detail].filter(Boolean).join(' · '),
      fields: [
        { k: 'action', label: '动作', type: 'readonly' },
        { k: 'table_name', label: '板块', type: 'readonly' },
        { k: 'record_id', label: '记录', type: 'readonly' },
        { k: 'detail', label: '详情', type: 'readonly' },
      ],
    },
    {
      key: 'applications',
      label: '加入报名',
      table: 'applications',
      titleField: 'name',
      pendingStatus: 'open',
      desc: '加入页报名表收上来的东西。处理完标「已处理」；确认不用再跟进就「封存」，会收进列表底部的存档里，不再占位置。',
      order: { col: 'created_at', asc: false },
      fields: [
        { k: 'name', label: '称呼', type: 'text', required: true },
        { k: 'mc_id', label: '正版 ID', type: 'text' },
        { k: 'contact', label: '联系方式', type: 'text', span: 2 },
        { k: 'about', label: '想做什么 / 自我介绍', type: 'textarea', span: 2, rows: 5 },
        { k: 'status', label: '状态', type: 'select', options: OPT_APP_STATUS },
        { k: 'note', label: '内部备注', type: 'textarea', span: 2, rows: 3, placeholder: '聊到哪一步、适合什么活，只有后台能看到' },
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
          { k: 'form_desc', label: '报名表上方那段话', type: 'area' },
          { k: 'href', label: '群链接（可选，填了才显示「直接进群」）', type: 'text' },
          { k: 'notes', label: '底部三行备注', type: 'lines' },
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
        { k: 'feed_empty', label: '筛选后没内容时那句话', type: 'text' },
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
      key: 'machines', label: '机器坐标页',
      fields: [
        { k: 'kicker', label: '眉题', type: 'text' },
        { k: 'title', label: '大标题', type: 'text' },
        { k: 'lede', label: '副题', type: 'area' },
        { k: 'note', label: '标题下那句小字', type: 'area' },
      ],
    },
    {
      key: 'election', label: '成员页 · 群务选举',
      fields: [
        { k: 'title', label: '段落标题', type: 'text' },
        { k: 'lede', label: '段落说明', type: 'area' },
        { k: 'rule', label: '换选说明（横幅那句）', type: 'text' },
        { k: 'empty', label: '名单为空时的那句话', type: 'text' },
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
          { k: 'thanks', label: '第三段（特别鸣谢）', type: 'text' },
        ] },
        { k: 'count_format', label: '人数写法（{n} 会替换成实际人数）', type: 'group', fields: [
          { k: 'core', label: '第一段计数', type: 'text' },
          { k: 'team', label: '第二段计数', type: 'text' },
          { k: 'thanks', label: '第三段计数', type: 'text' },
        ] },
        { k: 'notes', label: '各分组说明', type: 'group', fields: [
          { k: 'core', label: '管理层', type: 'area' },
          { k: 'team', label: '成员', type: 'area' },
          { k: 'thanks', label: '特别鸣谢', type: 'area' },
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
  let adminUid = null;
  let cache = {};
  let copySpyOff = null; // 文案页目录的滚动监听，离开那一屏时摘掉
  const COUNTS = {}; // key -> { total, pending }

  // 操作日志：失败不影响主流程（比如还没跑 phase8.sql）
  const logAdmin = (action, table, id, detail) => {
    sb.from('admin_logs').insert({
      user_id: adminUid,
      action,
      table_name: table,
      record_id: String(id == null ? '' : id),
      detail: String(detail == null ? '' : detail),
    }).then(() => {}, () => {});
  };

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
    adminUid = session.user.id;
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

  /* 概览单列，其余按主类分组。主类可收起，有待办时主类上也挂一个角标，
     收起来也知道「里面有事」。收起状态记在 localStorage。 */
  const NAV_GROUPS = [
    {
      key: 'content', label: '内容',
      items: [['posts', '社区帖子'], ['articles', '文章'], ['comments', '评论']],
    },
    {
      key: 'pages', label: '页面',
      items: [
        ['members', '成员'], ['works', '成果'], ['events', '活动'], ['admin_event_rsvps', '活动报名'],
        ['history_items', '历史'], ['machines', '机器坐标'], ['election_seats', '群务选举'],
      ],
    },
    {
      key: 'ops', label: '运营',
      items: [['applications', '加入报名'], ['invite_codes', '邀请码'], ['admin_logs', '操作日志'], ['media', '媒体文件'], ['settings', '站点文案']],
    },
  ];
  const NAV_FOLD_KEY = 'bz.admin.navFolded';
  const navFolded = (() => {
    try { return new Set(JSON.parse(localStorage.getItem(NAV_FOLD_KEY) || '[]')); } catch (e) { return new Set(); }
  })();
  const saveFolded = () => {
    try { localStorage.setItem(NAV_FOLD_KEY, JSON.stringify([...navFolded])); } catch (e) { /* 隐私模式就算了 */ }
  };

  function renderNav() {
    const item = (key, label) =>
      `<button type="button" data-key="${key}">${esc(label)}<em data-count="${key}"></em></button>`;

    $('#sideNav').innerHTML = [
      `<button type="button" data-key="overview">概览<em data-gpend="all"></em></button>`,
      ...NAV_GROUPS.map((g) => {
        const folded = navFolded.has(g.key);
        return `<div class="nav-group">
          <button class="nav-g" type="button" data-toggle="${g.key}" aria-expanded="${!folded}">
            <span>${esc(g.label)}</span>
            <em data-gpend="${g.key}"></em>
            <svg class="nav-caret" width="10" height="10" viewBox="0 0 24 24" fill="none"
                 stroke="currentColor" stroke-width="2.2" aria-hidden="true">
              <path d="M6 9l6 6 6-6" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
          <div class="nav-sub${folded ? ' is-folded' : ''}">
            <div class="nav-sub-in">
            ${g.items.map(([k, l]) => item(k, l)).join('')}
            </div>
          </div>
        </div>`;
      }),
    ].join('');

    $$('#sideNav [data-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.dataset.key === currentKey) return;
        open(btn.dataset.key);
      });
    });

    $$('#sideNav [data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        // 折叠动画靠 class（grid rows 收放 + 淡出），hidden 是硬切就不动了
        const sub = btn.nextElementSibling;
        const folding = !sub.classList.contains('is-folded');
        sub.classList.toggle('is-folded', folding);
        btn.setAttribute('aria-expanded', String(!folding));
        if (folding) navFolded.add(btn.dataset.toggle);
        else navFolded.delete(btn.dataset.toggle);
        saveFolded();
      });
    });
  }

  const markNav = (key) => {
    $$('#sideNav [data-key]').forEach((b) => b.classList.toggle('is-on', b.dataset.key === key));
    // 当前板块被收在折起来的主类里，就把它展开
    const on = $(`#sideNav [data-key="${key}"]`);
    const sub = on && on.closest('.nav-sub');
    const head = sub && sub.previousElementSibling;
    if (sub && sub.classList.contains('is-folded')) {
      sub.classList.remove('is-folded');
      head.setAttribute('aria-expanded', 'true');
      navFolded.delete(head.dataset.toggle);
      saveFolded();
    }
  };

  const collOf = (key) => COLLECTIONS.find((c) => c.key === key);

  /* 各板块总数 + 待审核数，侧栏和概览都用 */
  async function loadCounts() {
    await Promise.all(
      COLLECTIONS.map(async (c) => {
        const pendStatus = c.pendingStatus || 'pending';
        // 报名封存后不算在册数里，概览和侧栏的数字都不再算它
        const totalQ = c.key === 'applications'
          ? sb.from(c.table).select('*', { count: 'exact', head: true }).neq('status', 'archived')
          : sb.from(c.table).select('*', { count: 'exact', head: true });
        const [total, pend] = await Promise.all([
          totalQ,
          pendStatus === '__none'
            ? Promise.resolve({ count: 0 })
            : sb.from(c.table).select('*', { count: 'exact', head: true }).eq('status', pendStatus),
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
        el.textContent = `${pending} ${c.pendingStatus === 'open' ? '待处理' : '待审'}`;
        el.classList.add('warn');
      } else {
        el.textContent = total ? String(total) : '';
        el.classList.remove('warn');
      }
    });

    // 主类上的汇总角标：折起来也看得见「这里面有活」
    let allPending = 0;
    NAV_GROUPS.forEach((g) => {
      const pending = g.items.reduce((n, [k]) => n + ((COUNTS[k] || {}).pending || 0), 0);
      allPending += pending;
      const el = document.querySelector(`[data-gpend="${g.key}"]`);
      if (!el) return;
      el.textContent = pending ? `${pending} 待办` : '';
      el.classList.toggle('warn', pending > 0);
    });

    const all = document.querySelector('[data-gpend="all"]');
    if (all) {
      all.textContent = allPending ? `${allPending} 待办` : '';
      all.classList.toggle('warn', allPending > 0);
    }
  }

  /* ---------- 打开板块 ---------- */

  async function open(key) {
    currentKey = key;
    editingId = null;
    markNav(key);
    if (key !== 'settings' && copySpyOff) { copySpyOff(); copySpyOff = null; }

    if (key === 'overview') {
      $('#viewTitle').textContent = '概览';
      $('#viewSub').textContent = '待审的稿子、各板块的内容量，都在这一屏。';
      $('#newBtn').hidden = true;
      await renderOverview();
      return;
    }

    if (key === 'media') {
      $('#viewTitle').textContent = '媒体文件';
      $('#viewSub').textContent = '图都放在 Supabase 的 media 桶里。这一屏告诉你哪些图已经没人引用了。';
      $('#newBtn').hidden = true;
      await renderMedia();
      return;
    }

    const c = collOf(key);
    $('#viewTitle').textContent = key === 'settings' ? '站点文案' : c.label;
    $('#viewSub').textContent = key === 'settings'
      ? '全站页面上那些字都在这里改。存了之后刷新前台就能看到。'
      : (c.desc || '');
    $('#newBtn').hidden = key === 'settings' || !!c.noCreate || !!c.reviewOnly;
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
        ${pending > 0 ? `<span class="dc-pend">${pending} ${c.pendingStatus === 'open' ? '待处理' : '待审'}</span>` : ''}
      </button>`;
    }).join('');

    // 待审核队列：社区帖子 + 文章
    const [pp, ap, jp] = await Promise.all([
      sb.from('posts').select('id,title,author_name,created_at').eq('status', 'pending').order('created_at', { ascending: true }),
      sb.from('articles').select('id,title,author_name,created_at').eq('status', 'pending').order('created_at', { ascending: true }),
      // 报名表是三期才加的，没建表时静默跳过
      sb.from('applications').select('id,name,contact,mc_id,about,created_at')
        .eq('status', 'open').order('created_at', { ascending: true }),
    ]);
    const queue = [
      ...(pp.data || []).map((r) => ({ ...r, table: 'posts', label: '社区帖子' })),
      ...(ap.data || []).map((r) => ({ ...r, table: 'articles', label: '文章' })),
    ];
    const apps = (jp && jp.data) || [];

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

    const appsHtml = apps.length
      ? apps.map((r) => `<div class="review-row app-row" data-id="${r.id}">
          <div class="t">
            <b>${esc(r.name || '（没填名字）')}</b>
            <small>${esc([r.mc_id, r.contact].filter(Boolean).join(' · ') || '没留联系方式')}${r.created_at ? ' · ' + r.created_at.slice(0, 10) : ''}</small>
            ${r.about ? `<span class="app-about">${esc(String(r.about).slice(0, 90))}</span>` : ''}
          </div>
          <div class="ops">
            <button data-app-edit="${r.id}" type="button">看看</button>
            <button class="ok" data-app-done="${r.id}" type="button">已处理</button>
          </div>
        </div>`).join('')
      : `<div class="review-empty">还没有新报名。报名表在「加入」页最下面。</div>`;

    $('#view').innerHTML = `
      <div class="dash">
        <div class="dash-cards">${cards}</div>
        <section class="dash-box">
          <div class="dash-head"><h2>待审核</h2><span class="dash-sub">成员投稿都在这里排队，通过后前台立即可见</span></div>
          <div class="review-list">${queueHtml}</div>
        </section>
        <section class="dash-box">
          <div class="dash-head"><h2>新的报名</h2><span class="dash-sub">加入页交上来的。处理完点「已处理」，记录还留着</span></div>
          <div class="review-list">${appsHtml}</div>
        </section>
        <section class="dash-box">
          <div class="dash-head"><h2>页面上的字</h2><span class="dash-sub">首页、关于、社区页这些文案在「站点文案」里改</span></div>
          <button class="dash-cta" type="button" data-open="settings">去改站点文案 →</button>
        </section>
      </div>`;

    $$('[data-open]', $('#view')).forEach((b) =>
      b.addEventListener('click', () => open(b.dataset.open)));

    // 报名：点「看看」直接进编辑页，点「已处理」把状态改掉
    $$('[data-app-edit]', $('#view')).forEach((b) =>
      b.addEventListener('click', () => {
        const row = apps.find((r) => r.id === b.dataset.appEdit);
        const c = collOf('applications');
        if (c && row) { currentKey = 'applications'; markNav('applications'); renderForm(c, row); }
        else open('applications');
      }));

    $$('[data-app-done]', $('#view')).forEach((b) =>
      b.addEventListener('click', async () => {
        const { error: e2 } = await sb.from('applications')
          .update({ status: 'done' }).eq('id', b.dataset.appDone);
        if (e2) return statusbar('没改成：' + e2.message);
        logAdmin('处理报名', 'applications', b.dataset.appDone, '已处理');
        statusbar('已标记为处理完；要收起来可去「加入报名」点封存');
        loadCounts();
        renderOverview();
      }));

    $$('[data-review]', $('#view')).forEach((b) =>
      b.addEventListener('click', async () => {
        const [table, id, next] = b.dataset.review.split('|');
        const { error } = await sb.from(table).update({ status: next }).eq('id', id);
        if (error) return statusbar('没改成：' + error.message);
        logAdmin(next === 'published' ? '审核通过' : '退回稿子', table, id, next);
        statusbar(next === 'published' ? '已通过，前台可见' : '已退回草稿');
        renderOverview();
      }));

    $$('[data-review-edit]', $('#view')).forEach((b) =>
      b.addEventListener('click', () => {
        const [table, id] = b.dataset.reviewEdit.split('|');
        const c = collOf(table);
        if (!c) return;
        if (c.reviewOnly) { renderReview(c, id); return; }
        const row = cache[table] && cache[table].find((r) => r.id === id);
        if (row) { currentKey = table; renderForm(c, row); }
        else open(table);
      }));
  }

  /* ---------- 列表 ---------- */

  const STATUS_LABEL = {
    published: ['已发布', 'on'],
    pending: ['待审核', 'pend'],
    draft: ['草稿', ''],
    open: ['待处理', 'pend'],
    doing: ['沟通中', 'on'],
    done: ['已处理', ''],
    archived: ['已封存', ''],
    visible: ['正常', 'on'],
    hidden: ['已隐藏', 'pend'],
  };
  const NEXT_STATUS = {
    pending: 'published', published: 'draft', draft: 'pending',
    open: 'doing', doing: 'done', done: 'open',
    visible: 'hidden', hidden: 'visible',
  };
  // 批量审核时统一改成哪个状态
  const APPROVE_STATUS = { posts: 'published', articles: 'published', comments: 'visible' };
  // 每个板块自己的搜索词 / 状态筛选
  const listUi = new Map();
  const uiOf = (key) => {
    if (!listUi.has(key)) listUi.set(key, { q: '', status: 'all' });
    return listUi.get(key);
  };

  /* 一行一条；分组列表和普通列表共用 */
  const rowHtml = (c, row) => {
    const title = row[c.titleField] || '（未命名）';
    const sub = (c.rowSub ? c.rowSub(row) : '') || row.excerpt || row.description || row.note || row.body || row.about || '';
    const when = row.updated_at ? row.updated_at.slice(0, 10) : (row.created_at || '').slice(0, 10);
    const [label, cls] = STATUS_LABEL[row.status] || STATUS_LABEL.draft;
    const key = String(row[c.idField || 'id']);
    const toggle = c.noStatus
      ? '<span></span>'
      : NEXT_STATUS[row.status]
        ? `<button class="pill ${cls}" data-toggle="${esc(key)}" type="button"
            title="点一下换一个状态">${label}</button>`
        : `<span class="pill ${cls} is-static">${label}</span>`;
    const link = c.rowLink ? c.rowLink(row) : '';
    const viewBtn = c.reviewOnly
      ? `<button data-view="${esc(key)}" type="button">查看</button>`
      : c.noEdit ? '' : `<button data-edit="${esc(key)}" type="button">编辑</button>`;
    const archiveBtn = c.key === 'applications' && row.status === 'done'
      ? `<button data-archive="${esc(key)}" type="button">封存</button>`
      : '';
    const unarchiveBtn = c.key === 'applications' && row.status === 'archived'
      ? `<button data-unarchive="${esc(key)}" type="button">解封</button>`
      : '';
    const search = [row[c.titleField], row.author_name, row.name, row.code, row.body, row.excerpt,
      row.description, row.note, row.about, row.slug].filter(Boolean).join(' ').toLowerCase();
    const selectable = !c.noDelete || !!APPROVE_STATUS[c.key];
    return `<div class="row" data-key="${esc(key)}" data-status="${esc(row.status || '')}" data-search="${esc(search)}">
        ${selectable
          ? `<input class="row-pick" type="checkbox" data-pick="${esc(key)}" aria-label="选择这一条">`
          : '<span></span>'}
        <div class="t"><b>${esc(title)}</b><small>${esc(String(sub).slice(0, 70))}</small></div>
        ${toggle}
        <span class="when">${esc(when)}</span>
        <div class="ops">
          ${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${esc(c.linkText || '打开')}</a>` : ''}
          ${viewBtn}
          ${archiveBtn}${unarchiveBtn}
          ${c.noDelete ? '' : `<button class="del" data-del="${esc(key)}" type="button">删除</button>`}
        </div>
      </div>`;
  };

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
    // 报名封存后收进底部存档，不占主列表的位置
    const archivedRows = c.key === 'applications'
      ? data.filter((r) => r.status === 'archived')
      : [];
    const listRows = c.key === 'applications'
      ? data.filter((r) => r.status !== 'archived')
      : data;

    const badge = $(`[data-count="${c.key}"]`);
    if (badge && !badge.classList.contains('warn')) {
      badge.textContent = listRows.length ? String(listRows.length) : '';
    }

    if (!listRows.length && !archivedRows.length) {
      $('#view').innerHTML = `<div class="empty">${c.noCreate
        ? '这里还什么都没有。'
        : '还没有内容。点右上角「＋ 新建」写第一条。'}</div>`;
      return;
    }

    let mainHtml = '';
    if (!listRows.length) {
      mainHtml = '<div class="empty">没有待跟进的了，封存的记录在下面。</div>';
    } else if (c.groupBy) {
      const opts = c.groupOptions || [];
      const known = new Set(opts.map((o) => o.v));
      const blocks = opts
        .map((o) => ({ o, rows: listRows.filter((r) => (r[c.groupBy] || '') === o.v) }))
        .filter((g) => g.rows.length)
        .map((g) => `<section class="grp-block">
            <div class="rg-head">
              <h3>${esc(g.o.l)}</h3>
              <span class="rg-count">${g.rows.length} 条</span>
              <button class="rg-add" type="button" data-add-grp="${esc(g.o.v)}">＋ 加到这里</button>
            </div>
            <div class="rows">${g.rows.map((r) => rowHtml(c, r)).join('')}</div>
          </section>`);

      // 分组值对不上任何一段的老数据，单独捞出来，别让它凭空消失
      const rest = listRows.filter((r) => !known.has(r[c.groupBy] || ''));
      if (rest.length) {
        blocks.push(`<section class="grp-block is-orphan">
            <div class="rg-head">
              <h3>分组值不认识</h3>
              <span class="rg-count">${rest.length} 条</span>
              <span class="rg-tip">${esc(c.groupBy)} 不是 ${opts.map((o) => o.v).join(' / ')}</span>
            </div>
            <div class="rows">${rest.map((r) => rowHtml(c, r)).join('')}</div>
          </section>`);
      }
      mainHtml = blocks.join('');
    } else {
      mainHtml = `<div class="rows">${listRows.map((r) => rowHtml(c, r)).join('')}</div>`;
    }

    const archiveHtml = archivedRows.length
      ? `<details class="archived-box">
          <summary>已封存 ${archivedRows.length} 条</summary>
          <div class="rows">${archivedRows.map((r) => rowHtml(c, r)).join('')}</div>
        </details>`
      : '';

    const ui = uiOf(c.key);
    const statuses = [...new Set(data.map((r) => r.status).filter(Boolean))];
    const filterHtml = ['all', ...statuses].map((s) =>
      `<button class="list-filter${ui.status === s ? ' is-on' : ''}" type="button" data-status-filter="${esc(s)}">${
        s === 'all' ? '全部' : esc((c.statusLabels && c.statusLabels[s]) || (STATUS_LABEL[s] || [s])[0])
      }</button>`).join('');
    const canApprove = !!APPROVE_STATUS[c.key];
    const toolbar = `<div class="list-tools">
      <input class="list-search" type="search" placeholder="搜索标题 / 作者 / 内容" value="${esc(ui.q)}">
      <div class="list-filter-row">${filterHtml}</div>
      ${(c.noDelete && !canApprove) ? '' : `<div class="list-bulk">
        <label class="pick-all"><input type="checkbox" data-pick-all> 全选</label>
        ${canApprove ? '<button type="button" data-bulk-approve disabled>通过所选</button>' : ''}
        ${c.noDelete ? '' : '<button type="button" class="danger" data-bulk-del disabled>删除所选</button>'}
        <span class="pick-count"></span>
      </div>`}
    </div>`;

    $('#view').innerHTML = toolbar + mainHtml + '<div class="list-empty" hidden>没有匹配的条目。</div>' + archiveHtml;

    const keyField = c.idField || 'id';
    const find = (key) => data.find((r) => String(r[keyField]) === String(key));

    const applyFilters = () => {
      const q = ui.q.trim().toLowerCase();
      let shown = 0;
      let archivedShown = 0;
      $$('.row', $('#view')).forEach((row) => {
        const hit = (ui.status === 'all' || row.dataset.status === ui.status)
          && (!q || (row.dataset.search || '').includes(q));
        row.hidden = !hit;
        if (!hit) return;
        if (row.closest('.archived-box')) archivedShown += 1;
        else shown += 1;
      });
      const arch = $('.archived-box', $('#view'));
      if (arch) {
        arch.hidden = archivedShown === 0;
        if (ui.status === 'archived' && archivedShown) arch.open = true;
      }
      const empty = $('.list-empty', $('#view'));
      if (empty) empty.hidden = shown + archivedShown > 0;
    };

    const search = $('.list-search', $('#view'));
    search.addEventListener('input', () => { ui.q = search.value; applyFilters(); });

    $$('[data-status-filter]', $('#view')).forEach((b) => b.addEventListener('click', () => {
      ui.status = b.dataset.statusFilter;
      $$('[data-status-filter]', $('#view')).forEach((x) => x.classList.toggle('is-on', x === b));
      applyFilters();
    }));

    const refreshBulk = () => {
      const picked = $$('.row-pick', $('#view')).filter((x) => x.checked && !x.closest('.row').hidden && !x.closest('details:not([open])'));
      const n = picked.length;
      const del = $('[data-bulk-del]', $('#view'));
      const ok = $('[data-bulk-approve]', $('#view'));
      if (del) del.disabled = n === 0;
      if (ok) ok.disabled = n === 0;
      const count = $('.pick-count', $('#view'));
      if (count) count.textContent = n ? `${n} 条` : '';
    };

    $$('.row-pick', $('#view')).forEach((box) => box.addEventListener('change', refreshBulk));

    const all = $('[data-pick-all]', $('#view'));
    if (all) all.addEventListener('change', () => {
      $$('.row-pick', $('#view')).forEach((box) => {
        if (!box.closest('.row').hidden && !box.closest('details:not([open])')) box.checked = all.checked;
      });
      refreshBulk();
    });

    const bulkApprove = $('[data-bulk-approve]', $('#view'));
    if (bulkApprove) bulkApprove.addEventListener('click', async () => {
      const keys = $$('.row-pick', $('#view')).filter((x) => x.checked && !x.closest('.row').hidden && !x.closest('details:not([open])'))
        .map((x) => x.dataset.pick);
      if (!keys.length) return;
      bulkApprove.disabled = true;
      const { error } = await sb.from(c.table).update({ status: APPROVE_STATUS[c.key] }).in(keyField, keys);
      if (error) { bulkApprove.disabled = false; return statusbar('批量审核失败：' + error.message); }
      logAdmin('批量审核', c.table, keys.length + ' 条', keys.join(', '));
      statusbar(`已通过 ${keys.length} 条`);
      loadCounts();
      renderList(c);
    });

    const bulkDel = $('[data-bulk-del]', $('#view'));
    if (bulkDel) bulkDel.addEventListener('click', async () => {
      const keys = $$('.row-pick', $('#view')).filter((x) => x.checked && !x.closest('.row').hidden && !x.closest('details:not([open])'))
        .map((x) => x.dataset.pick);
      if (!keys.length) return;
      if (!confirm(`删除选中的 ${keys.length} 条？删了不能恢复。`)) return;
      const { error } = await sb.from(c.table).delete().in(keyField, keys);
      if (error) return statusbar('批量删除失败：' + error.message);
      logAdmin('批量删除', c.table, keys.length + ' 条', keys.join(', '));
      statusbar(`已删除 ${keys.length} 条`);
      loadCounts();
      renderList(c);
    });

    $$('[data-edit]', $('#view')).forEach((b) => b.addEventListener('click', () => {
      const row = find(b.dataset.edit);
      if (row) renderForm(c, row);
    }));

    $$('[data-view]', $('#view')).forEach((b) => b.addEventListener('click', () => {
      const row = find(b.dataset.view);
      if (row) renderReview(c, row);
    }));

    $$('[data-add-grp]', $('#view')).forEach((b) => b.addEventListener('click', () => {
      renderForm(c, { ...NEW_DEFAULTS, [c.groupBy]: b.dataset.addGrp });
    }));

    $$('[data-del]', $('#view')).forEach((b) => b.addEventListener('click', async () => {
      const row = find(b.dataset.del);
      if (!row) return;
      if (!confirm(`删除「${row[c.titleField] || '这一条'}」？删了不能恢复。`)) return;
      const { error: e2 } = await sb.from(c.table).delete().eq(keyField, row[keyField]);
      if (e2) return statusbar('删除失败：' + e2.message);
      logAdmin('删除', c.table, row[keyField], row[c.titleField] || '');
      statusbar('已删除');
      loadCounts();
      renderList(c);
    }));

    $$('[data-toggle]', $('#view')).forEach((b) => b.addEventListener('click', async () => {
      const row = find(b.dataset.toggle);
      if (!row) return;
      const next = NEXT_STATUS[row.status] || 'published';
      const { error: e2 } = await sb.from(c.table).update({ status: next }).eq(keyField, row[keyField]);
      if (e2) return statusbar('改不动：' + e2.message);
      logAdmin('改状态', c.table, row[keyField], next);
      const lbl = (STATUS_LABEL[next] || ['已更新'])[0];
      statusbar(next === 'published' ? '已发布，前台可见' : '已改为「' + lbl + '」');
      loadCounts();
      renderList(c);
    }));

    const setAppStatus = async (id, next, message) => {
      const { error: e2 } = await sb.from('applications').update({ status: next }).eq('id', id);
      if (e2) return statusbar('没改成：' + e2.message);
      logAdmin(next === 'archived' ? '封存报名' : '解封报名', 'applications', id, next);
      statusbar(message);
      loadCounts();
      renderList(c);
    };

    $$('[data-archive]', $('#view')).forEach((b) => b.addEventListener('click', () =>
      setAppStatus(b.dataset.archive, 'archived', '已封存，收进底部存档')));

    $$('[data-unarchive]', $('#view')).forEach((b) => b.addEventListener('click', () =>
      setAppStatus(b.dataset.unarchive, 'done', '已解封，放回已处理')));

    applyFilters();
  }

  /* ---------- 只读审核：文章 / 评论 ----------
     后台对这两张表只有审核和删除权限，正文一律不许改。 */
  async function renderReview(c, row) {
    const id = typeof row === 'string' ? row : (row && row.id);
    let data = row && typeof row === 'object' ? row : null;
    if (!data) {
      const { data: fetched, error } = await sb.from(c.table).select('*').eq('id', id).maybeSingle();
      if (error || !fetched) {
        statusbar('读不到这一条：' + (error ? error.message : '可能已经被删除'));
        return;
      }
      data = fetched;
    }

    currentKey = c.key;
    markNav(c.key);
    editingId = null;
    $('#viewTitle').textContent = '查看' + c.label;
    $('#viewSub').textContent = '只读审核：可以决定状态或删除，内容不能在这里修改。';
    $('#newBtn').hidden = true;

    const [label, cls] = STATUS_LABEL[data.status] || STATUS_LABEL.draft;
    let meta = '';
    let body = '';
    let actions = '';

    if (c.key === 'articles') {
      meta = [
        PV_KIND[data.kind] || '随笔',
        data.author_name,
        data.published_on,
        data.read_minutes ? data.read_minutes + ' 分钟' : '',
      ].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('');
      body = '<div class="review-body">' + (md(data.body || '') || '<p class="muted">（正文是空的）</p>') + '</div>';
      actions = `
        <button class="ok" type="button" data-set-status="published">通过并发布</button>
        <button type="button" data-set-status="draft">退回草稿</button>
        <button class="btn-ghost" type="button" data-review-pv>预览</button>`;
    } else {
      meta = [
        data.author_name || '匿名',
        data.created_at ? String(data.created_at).slice(0, 16).replace('T', ' ') : '',
      ].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('');
      body = '<div class="review-comment">' + esc(data.body || '（空评论）') + '</div>';
      actions = `
        <button class="ok" type="button" data-set-status="visible">恢复正常</button>
        <button type="button" data-set-status="hidden">隐藏这条</button>
        ${data.post_id ? `<a class="btn-ghost" href="/main/p/?id=${encodeURIComponent(data.post_id)}#comments" target="_blank" rel="noopener">看原帖</a>` : ''}`;
    }

    $('#view').innerHTML = `
      <article class="review-detail">
        <div class="rd-head">
          <h2>${esc(c.key === 'articles' ? (data.title || '（未命名）') : (data.author_name || '匿名评论'))}</h2>
          <span class="pill ${cls} is-static">${esc(label)}</span>
        </div>
        <div class="rd-meta">${meta}</div>
        ${c.key === 'articles' && data.excerpt ? `<p class="rd-excerpt">${esc(data.excerpt)}</p>` : ''}
        ${body}
        <div class="rd-actions">
          ${actions}
          <span class="spacer"></span>
          <button class="danger" type="button" data-review-del>删除${c.key === 'articles' ? '文章' : '评论'}</button>
          <button class="btn-ghost" type="button" data-review-back>返回列表</button>
        </div>
      </article>`;

    const back = () => open(c.key);
    $('[data-review-back]').addEventListener('click', back);

    $('[data-review-pv]')?.addEventListener('click', () =>
      openPreview('文章 · 前台预览', pvArticle(data)));

    $$('[data-set-status]', $('#view')).forEach((b) => b.addEventListener('click', async () => {
      const next = b.dataset.setStatus;
      const { error } = await sb.from(c.table).update({ status: next }).eq('id', data.id);
      if (error) return statusbar('没改成：' + error.message);
      logAdmin(next === 'published' || next === 'visible' ? '审核通过' : '审核处理', c.table, data.id, next);
      statusbar('已改为「' + ((STATUS_LABEL[next] || ['已更新'])[0]) + '」');
      data.status = next;
      loadCounts();
      renderReview(c, data);
    }));

    $('[data-review-del]').addEventListener('click', async () => {
      const what = c.key === 'articles'
        ? `文章「${data.title || '这一篇'}」`
        : `这条评论（${data.author_name || '匿名'}）`;
      if (!confirm(`删除${what}？删了不能恢复。`)) return;
      const { error } = await sb.from(c.table).delete().eq('id', data.id);
      if (error) return statusbar('删除失败：' + error.message);
      logAdmin('删除', c.table, data.id, data.title || data.author_name || '');
      statusbar('已删除');
      loadCounts();
      open(c.key);
    });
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

  /* ---------- 前台预览 ----------
     点「预览」把表单里当下的内容（哪怕还没保存）按前台的样子渲染出来。
     iframe 里挂的是站点自己的 style.css，所以看到的就是真的排版。 */

  const PV_CAT = { daily: '日常', build: '建筑', land: '景观', explore: '探索', create: '创作' };
  const PV_WORK = { build: '建筑', land: '景观', event: '活动' };
  const PV_KIND = { notice: '公告', retro: '复盘', method: '方法', note: '随笔' };

  const pvInitial = (name) => esc((String(name || '成').trim().charAt(0)) || '·');

  const pvAva = (initial, url) => (url
    ? '<img src="' + esc(url) + '" alt="">'
    : esc(initial || '·'));

  const pvPost = (d) => '<article class="topic' + (d.pinned ? ' is-pinned' : '') + '">'
    + '<div class="topic-head">'
    + '<span class="avatar has-skin">' + pvAva(pvInitial(d.author_name), d.avatar_url) + '</span>'
    + '<div class="who">' + esc(d.author_name || '匿名') + '<small>' + esc(d.author_group || '') + '</small></div>'
    + (d.pinned ? '<span class="tag-pin">置顶</span>' : '')
    + '<span class="when">刚刚</span>'
    + '</div>'
    + '<a class="topic-open" href="#" onclick="return false">'
    + '<h2>' + esc(d.title || '（无标题）') + '</h2>'
    + (d.body ? '<p>' + esc(String(d.body).replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/[*#>]/g, ' ').slice(0, 150)) + '</p>' : '')
    + (d.cover_url ? '<div class="topic-img"><img src="' + esc(d.cover_url) + '" alt=""></div>' : '')
    + '</a>'
    + '<div class="topic-actions">'
    + '<button class="act like" type="button">' + PV_ICON.heart + '<b>0</b></button>'
    + '<a class="act" href="#" onclick="return false">' + PV_ICON.chat + '<b>0</b></a>'
    + '<button class="act" type="button">' + PV_ICON.share + '<span>分享</span></button>'
    + '<span class="act view">' + PV_ICON.eye + '<b>0</b></span>'
    + '</div></article>';

  const pvArticle = (d) => '<div class="post-head">'
    + '<div class="wrap">'
    + '<div class="kicker">JOURNAL · ' + esc(PV_KIND[d.kind] || '随笔') + '</div>'
    + '<h1>' + esc(d.title || '（无标题）') + '</h1>'
    + '<div class="post-meta">'
    + '<span>' + esc(d.published_on || new Date().toISOString().slice(0, 10)) + '</span>'
    + '<span>' + esc([d.author_group, d.author_name].filter(Boolean).join(' · ') || '未署名') + '</span>'
    + (d.read_minutes ? '<span>' + esc(d.read_minutes) + ' 分钟</span>' : '')
    + '</div></div></div>'
    + '<div class="wrap"><article class="post-body">' + md(d.body || '') + '</article></div>';

  const pvMember = (d) => '<article class="member">'
    + '<div class="avatar has-skin">' + pvAva(d.initial || pvInitial(d.name), d.avatar_url) + '</div>'
    + '<h3>' + esc(d.name || '名字') + '</h3>'
    + '<div class="m-role">' + esc(d.group_name || '') + '</div>'
    + '<p>' + esc(d.note || '') + '</p>'
    + '<div class="since">' + (d.since ? '加入 ' + esc(d.since) : '') + '</div>'
    + '</article>';

  const pvCore = (d, lead) => {
    const tags = String(d.tags || '').split(/[,，]/).map((t) => t.trim()).filter(Boolean);
    return '<article class="core-card' + (lead ? ' is-lead' : '') + '">'
      + '<div class="core-top">'
      + '<div class="avatar has-skin">' + pvAva(d.initial || pvInitial(d.name), d.avatar_url) + '</div>'
      + '<div><h3>' + esc(d.name || '名字') + '</h3><div class="m-role">' + esc(d.group_name || '') + '</div></div>'
      + '</div>'
      + '<p>' + esc(d.note || '') + '</p>'
      + (tags.length ? '<div class="core-tags">' + tags.map((t) => '<span>' + esc(t) + '</span>').join('') + '</div>' : '')
      + '<div class="core-foot">' + esc(d.since || '') + '</div>'
      + '</article>';
  };

  const pvWork = (d) => '<a class="work" href="#" onclick="return false">'
    + '<div class="plate"><span class="tag">' + esc(PV_WORK[d.category] || '建筑') + '</span>'
    + '<span class="glyph">' + esc(d.glyph || '洲') + '</span></div>'
    + '<div class="work-body"><h3>' + esc(d.title || '标题') + '</h3>'
    + '<p>' + esc(d.description || '') + '</p>'
    + '<div class="work-meta"><span>' + esc(PV_WORK[d.category] || '') + '</span><span>' + esc(d.year || '') + '</span></div>'
    + '</div></a>';

  const pvEvent = (d) => '<article class="event">'
    + '<div class="date">' + esc(d.event_date || '') + '</div>'
    + '<div><h3>' + esc(d.title || '标题') + '</h3>'
    + '<p>' + esc(d.description || '') + (d.place ? ' · ' + esc(d.place) : '') + '</p></div>'
    + '<span class="state is-live">筹备中</span></article>';

  const pvHistory = (d) => '<article class="town-item' + (d.image_url ? ' has-shot' : '') + '">'
    + '<div class="town-year">' + esc(d.year || '年份') + '</div>'
    + '<div class="town-body"><h3>' + esc(d.title || '标题') + '</h3>'
    + '<p>' + esc(d.description || '') + '</p>'
    + (d.image_url ? '<span class="town-shot is-static"><img src="' + esc(d.image_url) + '" alt=""><span>放大看</span></span>' : '')
    + '</div></article>';

  const PV_ICON = {
    heart: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 20s-7-4.4-7-9a4 4 0 017-2.6A4 4 0 0119 11c0 4.6-7 9-7 9z" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    chat: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M20 12a7 7 0 01-7 7H8l-4 3v-8a7 7 0 017-7h2a7 7 0 017 7z" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    eye: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6-10-6-10-6z" stroke-linecap="round"/><circle cx="12" cy="12" r="2.6"/></svg>',
    share: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="M8.2 10.8l7.6-4.3M8.2 13.2l7.6 4.3" stroke-linecap="round"/></svg>',
  };

  const pvMarkup = (c, d) => {
    switch (c.preview) {
      case 'post': return '<div class="feed-list">' + pvPost(d) + '</div>';
      case 'article': return pvArticle(d);
      case 'member': return d.section === 'core'
        ? '<div class="core">' + pvCore(d, true) + '</div>'
        : '<div class="members">' + pvMember(d) + '</div>';
      case 'work': return '<div class="works-grid">' + pvWork(d) + '</div>';
      case 'event': return '<div class="events">' + pvEvent(d) + '</div>';
      case 'history': return '<div class="town">' + pvHistory(d) + '</div>';
      default: return '';
    }
  };

  /* 文案样张：把这一组文字按站点的字号排一遍，看看长短合不合适 */
  const pvCopyMarkup = (g, value) => {
    const text = (k) => (value && typeof value[k] === 'string' ? value[k] : '');
    const title = text('title') || text('lede') || g.label;
    const lede = text('lede') || text('desc') || text('body') || text('note') || '';
    const kicker = text('kicker') || text('label') || g.key.toUpperCase();
    const parts = ['<div class="page-head is-compact"><div class="wrap">',
      '<div class="kicker">' + esc(kicker) + '</div>',
      '<h1>' + title + '</h1>',
      lede ? '<p class="lede">' + lede + '</p>' : '',
      '</div></div>'];
    const pairs = [];
    Object.keys(value || {}).forEach((k) => {
      const v = value[k];
      if (typeof v === 'string' && v && v !== title && v !== lede) pairs.push([k, v]);
      if (Array.isArray(v) && v.length) pairs.push([k, v.length + ' 项']);
    });
    if (pairs.length) {
      parts.push('<div class="wrap" style="padding-top:18px"><div class="facts">'
        + pairs.map((p) => '<div><dt>' + esc(p[0]) + '</dt><dd>' + esc(String(p[1]).slice(0, 60)) + '</dd></div>').join('')
        + '</div></div>');
    }
    return parts.join('');
  };

  const ensurePv = () => {
    if ($('#pvModal')) return;
    const el = document.createElement('div');
    el.className = 'pv-modal';
    el.id = 'pvModal';
    el.hidden = true;
    el.innerHTML = `
      <div class="pv-back" data-pv-close></div>
      <div class="pv-card">
        <div class="pv-head">
          <b>预览</b>
          <span class="pv-tip" id="pvTip"></span>
          <button class="pv-x" type="button" data-pv-close aria-label="关闭">×</button>
        </div>
        <iframe class="pv-frame" id="pvFrame" title="前台预览"></iframe>
      </div>`;
    document.body.appendChild(el);
    el.addEventListener('click', (e) => {
      if (e.target.closest('[data-pv-close]')) el.hidden = true;
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !el.hidden) el.hidden = true;
    });
  };

  function openPreview(title, html) {
    ensurePv();
    if (!html) { statusbar('这一块没有能预览的样子'); return; }
    const doc = '<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">'
      + '<link rel="stylesheet" href="/assets/style.css">'
      + '<style>'
      + 'html,body{min-height:0;height:auto}'
      + 'body{padding:22px 20px 34px;background:var(--paper);display:block;overflow-x:hidden}'
      + '.post-head{padding:0 0 8px}'
      + '.page-head{padding:0 0 8px}'
      + '.post-head .wrap,.page-head .wrap,.post-body{width:100%;max-width:none}'
      + '.post-body figure{margin:1.6em 0}'
      + '.topic:hover,.member:hover,.work:hover,.core-card:hover{transform:none;box-shadow:var(--sh-sm)}'
      + '.town-shot.is-static{cursor:default}'
      + '</style></head><body>' + html + '</body></html>';
    $('#pvFrame').srcdoc = doc;
    $('#pvTip').textContent = title;
    $('#pvModal').hidden = false;
  }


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
    active: true,
    max_uses: 1,
  };

  const pad2 = (n) => String(n).padStart(2, '0');

  /* timestamptz → datetime-local 需要的本地时间字符串 */
  function dtLocal(v) {
    if (!v) return '';
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()) +
      'T' + pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }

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

    if (f.type === 'readonly') {
      return `<div class="field${span}">
        ${head}
        <input type="text" value="${esc(val)}" disabled>
        ${f.help ? `<p class="help">${esc(f.help)}</p>` : ''}
      </div>`;
    }

    let inner = '';
    if (f.type === 'textarea') {
      inner = `<textarea name="${f.k}" rows="${f.rows || 4}" placeholder="${esc(f.placeholder || '')}">${esc(val)}</textarea>`;
    } else if (f.type === 'number') {
      inner = `<input type="number" name="${f.k}" value="${val === '' ? '' : esc(val)}">`;
    } else if (f.type === 'date') {
      inner = `<input type="date" name="${f.k}" value="${esc(String(val).slice(0, 10))}">`;
    } else if (f.type === 'datetime') {
      inner = `<input type="datetime-local" name="${f.k}" value="${esc(dtLocal(val))}">`;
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

  /* 把表单里的值收成一条记录（保存和预览共用） */
  function collectForm(c, form) {
    const payload = {};
    c.fields.forEach((f) => {
      if (f.type === 'readonly') return;
      const input = form.elements[f.k];
      if (!input) return;
      if (f.type === 'switch') {
        payload[f.k] = input.checked;
      } else if (f.type === 'number') {
        const n = parseInt(input.value, 10);
        payload[f.k] = Number.isNaN(n) ? 0 : n;
      } else if (f.type === 'date') {
        payload[f.k] = input.value || null;
      } else if (f.type === 'datetime') {
        payload[f.k] = input.value ? new Date(input.value).toISOString() : null;
      } else {
        const v = input.value.trim();
        payload[f.k] = v === '' ? null : v;
      }
    });
    return payload;
  }

  function renderForm(c, row) {
    // 文章和评论在后台是只读的，任何入口都不该落到编辑表单
    if (c.reviewOnly) { renderReview(c, row); return; }
    const isNew = !row;
    const data = row || { ...NEW_DEFAULTS };
    const keyField = c.idField || 'id';
    editingId = isNew ? null : String(row[keyField]);

    $('#viewTitle').textContent = isNew ? `新建${c.label}` : `编辑${c.label}`;
    $('#newBtn').hidden = true;

    const fields = c.fields.map((f) => fieldHtml(f, data[f.k])).join('');
    const canPreview = !!c.preview;

    $('#view').innerHTML = `
      <form class="form" id="editForm">
        <div class="form-grid">${fields}</div>
        <div class="form-actions">
          <button class="btn-primary" type="submit">${isNew ? '创建' : '保存'}</button>
          <button class="btn-ghost" type="button" id="cancelBtn">返回列表</button>
          ${canPreview ? '<button class="btn-ghost" type="button" id="previewBtn">预览</button>' : ''}
          <span class="spacer"></span>
          ${isNew ? '' : '<button class="danger" type="button" id="delBtn">删除这一条</button>'}
        </div>
        ${canPreview ? '<p class="help" style="margin:8px 0 0">预览用的是表单里现在的内容，不保存也能看。弹出窗口里就是前台的样子。</p>' : ''}
      </form>`;

    bindEditor();
    bindImageFields();
    bindSelects();

    $('#cancelBtn').addEventListener('click', () => open(c.key));

    if (canPreview) {
      $('#previewBtn').addEventListener('click', () => {
        const payload = collectForm(c, $('#editForm'));
        openPreview(`${c.label} · 前台预览`, pvMarkup(c, payload));
      });
    }

    if (!isNew) {
      $('#delBtn').addEventListener('click', async () => {
        if (!confirm('确定删除？删了不能恢复。')) return;
        const { error } = await sb.from(c.table).delete().eq(keyField, editingId);
        if (error) return statusbar('删除失败：' + error.message);
        logAdmin('删除', c.table, editingId, row[c.titleField] || '');
        statusbar('已删除');
        open(c.key);
      });
    }

    $('#editForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const payload = collectForm(c, form);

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
        ? await sb.from(c.table).update(payload).eq(keyField, editingId)
        : await sb.from(c.table).insert(payload);

      btn.disabled = false;
      btn.textContent = isNew ? '创建' : '保存';

      if (res.error) {
        statusbar('保存失败：' + res.error.message);
        return;
      }
      logAdmin(isNew ? '新建' : '保存', c.table,
        editingId || payload[keyField] || '', payload[c.titleField] || '');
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

  /* 文案页顶部的目录：点一下跳过去，滚动时高亮当前那一组 */
  function bindCopyNav() {
    const nav = $('#copyNav');
    if (!nav) return;

    const chips = $$('[data-jump]', nav);
    const secs = $$('#view section.copy-group[id]');
    const navH = () => nav.getBoundingClientRect().height;
    let lockUntil = 0; // 跳转途中先不让滚动监听改高亮，免得一路闪过去

    nav.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-jump]');
      if (!btn) return;
      const sec = document.getElementById('copy-group-' + btn.dataset.jump);
      if (!sec) return;
      const top = sec.getBoundingClientRect().top + window.scrollY - navH() - 14;
      chips.forEach((c) => c.classList.toggle('is-on', c === btn));
      lockUntil = Date.now() + 700;
      window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
    });

    // 换板块时先把上一次的滚动监听摘掉，别越积越多
    if (copySpyOff) copySpyOff();

    let ticking = false;
    const spy = () => {
      ticking = false;
      if (!document.body.contains(nav)) return;
      if (Date.now() < lockUntil) return;
      const line = navH() + 24;
      let active = secs[0];
      secs.forEach((s) => { if (s.getBoundingClientRect().top <= line) active = s; });
      if (!active) return;
      chips.forEach((c) =>
        c.classList.toggle('is-on', 'copy-group-' + c.dataset.jump === active.id));
    };
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(spy);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    copySpyOff = () => window.removeEventListener('scroll', onScroll);
    spy();
  }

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
          return `<section class="copy-group" id="copy-group-${esc(g.key)}">
            <h2>${esc(g.label)}</h2>
            <p class="help">数据库里还没有「${esc(g.key)}」这一组，这一屏暂时没法编辑。在 Supabase 跑过 supabase/copy.sql 之后，点
              <button type="button" class="copy-reload" data-reload>重新读取</button> 就会出现。</p>
          </section>`;
        }
        const body = g.fields.map((f) => copyField(f, g.key + '.' + f.k, val[f.k])).join('');
        return `<section class="copy-group" id="copy-group-${esc(g.key)}" data-group="${esc(g.key)}">
          <h2>${esc(g.label)}<em>${esc(g.key)}</em>
            <button class="copy-pv" type="button" data-pv="${esc(g.key)}">预览</button>
          </h2>
          <div class="copy-grid">${body}</div>
        </section>`;
      }).join('');

      // 顶部目录：十几组文案一屏放不下，给一条能跳、能定位的导航
      const jumpNav = `<nav class="copy-nav" id="copyNav" aria-label="文案分组导航">
        <span class="copy-nav-t">跳到</span>
        <div class="copy-nav-list">
          ${SETTINGS_SCHEMA.map((g) =>
            `<button type="button" data-jump="${esc(g.key)}">${esc(g.label)}</button>`).join('')}
        </div>
      </nav>`;

      // 已经下线的文案组（页面上不再显示），别再当成「未收录」挂出来
      const RETIRED = ['community.daily', 'community.recruiting', 'community.hiring', 'community.ai', 'community.hot'];
      const orphan = data
        .filter((row) => !SETTINGS_SCHEMA.some((g) => g.key === row.key))
        .filter((row) => RETIRED.indexOf(row.key) < 0)
        .map((row) => `<section class="copy-group">
            <h2>${esc(row.key)}<em>未收录</em></h2>
            <p class="help">这一组文案还没有中文编辑器，可以去数据库直接改，或告诉我们补上。</p>
          </section>`)
        .join('');

      $('#view').innerHTML = `
        <form class="form" id="settingsForm">
          ${jumpNav}
          ${sections}${orphan}
          <div class="form-actions sticky">
            <button class="btn-primary" type="submit">保存全部文案</button>
            <span class="help" style="margin:0 0 0 12px">存完刷新前台页面就能看到。想先看看效果，点每组的「预览」。</span>
          </div>
        </form>`;

      bindArrayEditors($('#view'));
      bindCopyNav();

      // 缺组时不用整页刷新：跑完 SQL 点一下「重新读取」
      $$('[data-reload]', $('#view')).forEach((b) =>
        b.addEventListener('click', () => renderSettings()));

      // 每组右上角的「预览」：把这一组现在填的值排成样张
      $$('[data-pv]', $('#view')).forEach((b) => b.addEventListener('click', () => {
        const g = SETTINGS_SCHEMA.find((x) => x.key === b.dataset.pv);
        if (!g) return;
        let value;
        try {
          value = collectGroup($('#settingsForm'), g, byKey[g.key] || {});
        } catch (err) {
          statusbar(err.message);
          return;
        }
        openPreview(`${g.label} · 文案样张`, pvCopyMarkup(g, value));
      }));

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
        if (!failed) {
          try { localStorage.removeItem('bz:data:settings?select=key,value'); } catch (err) { /* ignore */ }
        }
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

  /* ---------- 媒体文件：孤儿图清理 ----------
     桶里的图只进不出：删了帖子，图还在。这一屏把对象列出来，
     再去所有可能存图的地方找一遍引用，对不上的就是孤儿。 */

  const MEDIA_BUCKET = 'media';

  const fmtSize = (n) => {
    if (!n) return '—';
    if (n < 1024) return n + ' B';
    if (n < 1048576) return (n / 1024).toFixed(0) + ' KB';
    return (n / 1048576).toFixed(1) + ' MB';
  };

  /* 桶里的目录是 <uid>/<yyyymm>/<文件>，所以要一层层往下翻 */
  async function listMedia(prefix = '') {
    const out = [];
    let offset = 0;
    for (;;) {
      const { data, error } = await sb.storage.from(MEDIA_BUCKET).list(prefix, { limit: 100, offset });
      if (error) throw error;
      if (!data || !data.length) break;
      for (const item of data) {
        const full = prefix ? prefix + '/' + item.name : item.name;
        if (item.id) {
          out.push({
            path: full,
            size: (item.metadata && item.metadata.size) || 0,
            updated: item.updated_at || '',
          });
        } else {
          // 文件夹：继续往下翻
          out.push(...(await listMedia(full)));
        }
      }
      if (data.length < 100) break;
      offset += data.length;
    }
    return out;
  }

  /* 把所有「可能存图片地址」的字段拼成一大段文本，后面拿路径去里面找 */
  async function collectRefs() {
    const [posts, articles, members, history, works, profiles] = await Promise.all([
      sb.from('posts').select('body,cover_url'),
      sb.from('articles').select('body'),
      sb.from('members').select('avatar_url'),
      sb.from('history_items').select('image_url'),
      sb.from('works').select('cover_url'),
      sb.from('public_profiles').select('avatar_url'),
    ]);
    const parts = [];
    const put = (rows, fields) => (rows || []).forEach((r) => {
      fields.forEach((f) => { if (r[f]) parts.push(String(r[f])); });
    });
    put(posts.data, ['body', 'cover_url']);
    put(articles.data, ['body']);
    put(members.data, ['avatar_url']);
    put(history.data, ['image_url']);
    put(works.data, ['cover_url']);
    put(profiles.data, ['avatar_url']);
    return parts.join('\n');
  }

  async function mediaDelete(paths, btn) {
    if (!paths.length) return;
    if (btn) { btn.disabled = true; btn.textContent = '删除中…'; }
    try {
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await sb.storage.from(MEDIA_BUCKET).remove(paths.slice(i, i + 100));
        if (error) throw error;
      }
      statusbar(`删掉了 ${paths.length} 个文件`);
    } catch (e) {
      statusbar('删除失败：' + e.message);
    }
    if (btn) { btn.disabled = false; btn.textContent = '重试'; }
    renderMedia();
  }

  async function renderMedia() {
    $('#view').innerHTML = '<p class="muted">正在清点 media 桶…</p>';

    let files;
    let refs;
    try {
      const res = await Promise.all([listMedia(), collectRefs()]);
      files = res[0];
      refs = res[1];
    } catch (e) {
      $('#view').innerHTML = `<div class="empty">读不到存储：${esc(e.message)}<br>
        确认 supabase/storage.sql 跑过、media 桶存在，并且当前账号是管理员。</div>`;
      return;
    }

    const rows = files.map((f) => ({ ...f, orphan: refs.indexOf(f.path) < 0 }))
      .sort((a, b) => (a.updated < b.updated ? 1 : -1));
    const orphans = rows.filter((f) => f.orphan);
    const used = rows.length - orphans.length;
    const free = orphans.reduce((n, f) => n + (f.size || 0), 0);

    const head = `
      <div class="media-sum">
        <div class="ms-cell"><span>桶里的文件</span><b>${rows.length}</b></div>
        <div class="ms-cell"><span>还在用</span><b>${used}</b></div>
        <div class="ms-cell"><span>没人用</span><b>${orphans.length}</b></div>
        <div class="ms-cell"><span>可回收</span><b>${fmtSize(free)}</b></div>
      </div>
      <div class="media-ops">
        <button class="btn-ghost" type="button" id="mediaRescan">重新扫描</button>
        ${orphans.length ? `<button class="danger" type="button" id="mediaDelAll">删除这 ${orphans.length} 个孤儿图</button>` : ''}
        <span class="help" style="margin-left:auto">「没人用」= 所有帖子、文章、成员、历史、成果、头像里都找不到这个地址。</span>
      </div>`;

    if (!rows.length) {
      $('#view').innerHTML = head + '<div class="empty">桶里还没有文件。</div>';
    } else if (!orphans.length) {
      $('#view').innerHTML = head + '<div class="empty">没有孤儿图，桶是干净的。</div>';
    } else {
      $('#view').innerHTML = head + `<div class="media-list">${orphans.map((f) => {
        const url = sb.storage.from(MEDIA_BUCKET).getPublicUrl(f.path).data.publicUrl;
        return `<div class="media-row" data-path="${esc(f.path)}">
          <a class="media-thumb" href="${esc(url)}" target="_blank" rel="noopener">
            <img src="${esc(url)}" alt="" loading="lazy">
          </a>
          <div class="media-main">
            <b>${esc(f.path.split('/').pop())}</b>
            <small>${esc(f.path)}</small>
          </div>
          <span class="media-size">${fmtSize(f.size)}</span>
          <span class="when">${esc((f.updated || '').slice(0, 10))}</span>
          <button class="media-del" type="button" data-del-one="${esc(f.path)}">删除</button>
        </div>`;
      }).join('')}</div>`;
    }

    const rescan = $('#mediaRescan');
    if (rescan) rescan.addEventListener('click', () => renderMedia());

    const delAll = $('#mediaDelAll');
    if (delAll) {
      delAll.addEventListener('click', () => {
        const ok = confirm(`删除 ${orphans.length} 个没人引用的文件？\n\n删了不能恢复。图片一旦被别的地方用到就会立刻变成裂图，所以扫描过后没再改过内容才安全。`);
        if (!ok) return;
        mediaDelete(orphans.map((f) => f.path), delAll);
      });
    }

    $$('[data-del-one]', $('#view')).forEach((b) => {
      b.addEventListener('click', () => {
        if (!confirm('删掉这一个？删了不能恢复。')) return;
        mediaDelete([b.dataset.delOne], b);
      });
    });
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

  /* ---------- 侧栏底部的脚本版本 ----------
     改完后台还在用旧脚本时，这一行会和线上对不上，先刷新再看 */

  (() => {
    const src = (document.currentScript && document.currentScript.src) || '';
    const m = src.match(/[?&]v=([A-Za-z0-9]+)/);
    const foot = $('.side-foot');
    if (!m || !foot) return;
    const tag = document.createElement('span');
    tag.className = 'side-ver';
    tag.textContent = 'v' + m[1];
    tag.title = '这一页加载的脚本版本。刷新后台应该会变，没变就是还在用旧缓存。';
    foot.appendChild(tag);
  })();

  /* ---------- 启动 ---------- */

  start().catch((err) => {
    panel('login');
    say('启动失败：' + err.message);
  });
})();
