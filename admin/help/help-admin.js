/* ============================================================
   白鹭洲 · 求助站后台
   独立页面：求助大厅 + 私密工单。
   登录与主站后台共用同一个 Supabase 会话和管理员名单。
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

  const PANELS = ['boot', 'setup', 'login', 'denied', 'app'];
  const panel = (id) => {
    PANELS.forEach((p) => { $('#' + p).hidden = p !== id; });
  };

  if (!cfg.url || !cfg.anonKey) {
    panel('setup');
    return;
  }
  if (!window.supabase || !window.supabase.createClient) {
    $('#boot').textContent = 'Supabase SDK 没有加载成功，刷新一下再试。';
    return;
  }

  const sb = window.supabase.createClient(cfg.url, cfg.anonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  });

  /* ---------- 文案 ---------- */

  const HSTATUS = { open: '等待认领', claimed: '处理中', solved: '已解决', closed: '已取消' };
  const HURG = { low: '不急', normal: '正常', high: '急' };
  const HCAT = { build: '建筑', tech: '生电', mod: '模组', supply: '备货', other: '其他' };
  const TSTATUS = { open: '待处理', doing: '处理中', done: '已完成' };
  const TKIND = { help: '求助', join: '报名' };

  /* ---------- 可编辑文案 ----------
     存在 settings 表，每组的 value 是一个 JSON 对象。
     前端读不到或字段为空时，会继续用页面里的默认文案。 */
  const COPY_GROUPS = [
    {
      key: 'help_shared',
      label: '公共',
      fields: [
        ['brand', '站点名', '白鹭洲'],
        ['brand_sub', '站名后缀', '求助站'],
        ['search_ph', '顶栏搜索提示', '搜索求助'],
        ['publish', '顶栏发布按钮', '发出求助'],
        ['home', '返回主站按钮', '主站'],
        ['nav_hall', '导航 · 求助大厅', '求助大厅'],
        ['nav_guide', '导航 · 求助指南', '求助指南'],
        ['nav_ticket', '导航 · 私密工单', '私密工单'],
        ['nav_cover', '导航 · 开幕', '开幕'],
        ['foot_brand', '页脚站名', '白鹭洲 · 求助站'],
        ['foot_note', '页脚值守语', '灯火不熄 · 24H 岛民值守'],
        ['foot_home', '页脚返回主站', '返回主站 ↗'],
      ],
    },
    {
      key: 'help_cover',
      label: '开幕',
      fields: [
        ['kicker', '首屏眉题', '白鹭洲副站 · 夜间值守'],
        ['kicker_en', '首屏英文眉题', 'HELP STATION / 24H'],
        ['title', '大标题前段', '求助'],
        ['title_mark', '大标题标记字', '站'],
        ['lede', '首屏引导语', '夜里也有人醒着。卡住了、缺东西、想找人搭把手——\n把信号留在这里，岛民会看见。', 1],
        ['cta_primary', '主按钮', '进入求助大厅'],
        ['cta_secondary', '次按钮', '私密工单'],
        ['beacon_time', '灯塔时间', '24H'],
        ['beacon_note', '灯塔说明', '岛民值守'],
        ['index1_title', '目录 1 标题', '求助大厅'],
        ['index1_desc', '目录 1 说明', '公开求助、认领与状态流转'],
        ['index2_title', '目录 2 标题', '求助指南'],
        ['index2_desc', '目录 2 说明', '怎么求助、常见问题与值守须知'],
        ['index3_title', '目录 3 标题', '私密工单'],
        ['index3_desc', '目录 3 说明', '账号、权限、纠纷，只有运营组可见'],
      ],
    },
    {
      key: 'help_hall',
      label: '大厅',
      fields: [
        ['kicker', '页头眉题', '01 / THE HALL'],
        ['title', '页面标题', '求助大厅'],
        ['intro', '页头引导语', '公开求助都按时间排在这里。\n不用报名，看到能帮的就接。', 1],
        ['publish', '页头发布按钮', '发出求助'],
        ['search_guide_link', '搜索状态 · 指南链接', '去求助指南里搜 →'],
        ['foot_note', '页脚说明', '求助会公开显示；联系方式只给认领的人。'],
        ['pub_kicker', '发布弹窗眉题', 'NEW SIGNAL'],
        ['pub_title', '发布弹窗标题', '发出求助'],
        ['label_title', '表单 · 标题', '标题'],
        ['hint_title', '表单 · 标题提示', '一句话说清卡在哪'],
        ['ph_title', '表单 · 标题占位', '例：河岸的拱桥总是对不齐，想找人看看'],
        ['label_category', '表单 · 类型', '类型'],
        ['label_urgency', '表单 · 紧急程度', '紧急程度'],
        ['label_reward', '表单 · 悬赏', '悬赏'],
        ['hint_reward', '表单 · 悬赏提示', '可选'],
        ['ph_reward', '表单 · 悬赏占位', '例：一组砂岩 / 请喝一杯'],
        ['label_body', '表单 · 详细说明', '详细说明'],
        ['ph_body', '表单 · 正文占位', '卡在哪、想做成什么样、你已经试过什么。可以分几行写。', 1],
        ['label_location', '表单 · 位置', '位置'],
        ['hint_location', '表单 · 位置提示', '可选'],
        ['ph_location', '表单 · 位置占位', '主世界 120, 64, -230'],
        ['label_contact', '表单 · 联系方式', '联系方式'],
        ['hint_contact', '表单 · 联系方式提示', '可选'],
        ['ph_contact', '表单 · 联系方式占位', 'QQ / 游戏 ID'],
        ['contact_note', '表单 · 联系方式说明', '联系方式只在认领之后给认领人看，不会出现在公开列表里。', 1],
        ['cancel', '表单 · 取消按钮', '取消'],
        ['submit', '表单 · 提交按钮', '发出信号'],
        ['detail_title', '详情弹窗默认标题', '求助详情'],
      ],
    },
    {
      key: 'help_guide',
      label: '指南',
      fields: [
        ['kicker', '页头眉题', '02 / GUIDE'],
        ['title', '页面标题', '求助指南'],
        ['intro', '页头引导语', '先说清楚，再慢慢解决。\n大多数问题，在这里都能找到答案。', 1],
        ['search_hall_link', '搜索状态 · 大厅链接', '去大厅找求助 →'],
        ['how_kicker', '流程 · 眉题', 'HOW IT WORKS'],
        ['how_title', '流程 · 标题', '怎么求助'],
        ['step1_title', '步骤 1 标题', '把问题说清楚'],
        ['step1_desc', '步骤 1 说明', '在哪个维度、什么坐标、想做成什么样。生电和地形问题，附一张截图会快很多。', 1],
        ['step2_title', '步骤 2 标题', '等岛民认领'],
        ['step2_desc', '步骤 2 说明', '建筑、生电、备货，谁擅长谁来接。认领之后状态会变成「处理中」，你能看到是谁接的。', 1],
        ['step3_title', '步骤 3 标题', '一起把它解决'],
        ['step3_desc', '步骤 3 说明', '在游戏里碰头，或者把坐标和材料说清楚。解决后回来标一下，这条记录会留在岛上。', 1],
        ['faq_kicker', 'FAQ 眉题', 'FAQ'],
        ['faq_title', 'FAQ 标题', '常见问题'],
        ['faq_intro', 'FAQ 引导语', '大多数问题都有人问过。逐条展开看看，或者用右上角搜索。', 1],
        ['faq1_q', 'FAQ 1 问题', '公开求助和私密工单有什么区别？'],
        ['faq1_a', 'FAQ 1 回答', '公开求助会出现在大厅里，所有岛民都能看到并认领；私密工单只有你和运营组能看到，适合账号、权限、举报、纠纷这类不便公开的事。', 1],
        ['faq2_q', 'FAQ 2 问题', '发出求助后，多久会有人回应？'],
        ['faq2_a', 'FAQ 2 回答', '没有固定排班，值守岛民看到就会接，通常当天。把坐标、卡点和你试过什么写清楚，能快很多。', 1],
        ['faq3_q', 'FAQ 3 问题', '认领之后，怎么联系？'],
        ['faq3_a', 'FAQ 3 回答', '认领之后，接单的人能看到你留的联系方式，会主动来找你；你也能在详情里看到是谁接了这单。', 1],
        ['faq4_q', 'FAQ 4 问题', '问题解决了，需要做什么？'],
        ['faq4_a', 'FAQ 4 回答', '发起人或认领人点一下「标记已解决」就好。这条记录会以已解决的状态留在大厅里，别人也能翻到。', 1],
        ['faq5_q', 'FAQ 5 问题', '可以修改或撤回求助吗？'],
        ['faq5_a', 'FAQ 5 回答', '发出去的内容暂时不支持编辑。问题处理完之前，发起人可以在详情里撤回；写之前想清楚，比事后改更省事。', 1],
        ['faq6_q', 'FAQ 6 问题', '哪些事建议走私密工单？'],
        ['faq6_a', 'FAQ 6 回答', '涉及账号、白名单、权限、举报、玩家纠纷，或者不想公开坐标和材料的委托。走私密工单，不进入公开大厅。', 1],
        ['faq_empty', 'FAQ 空状态', '没有找到相关的问答。换个关键词，或者去大厅把问题发出来。', 1],
        ['rules_kicker', '须知 · 眉题', 'HOUSE RULES'],
        ['rules_title', '须知 · 标题', '值守须知'],
        ['rules_intro', '须知 · 引导语', '这里不是工单系统，也没有客服排班。是一群还醒着的人，顺手把灯留给下一个人。', 1],
        ['rule1_title', '规则 1 标题', '坐标优先'],
        ['rule1_desc', '规则 1 说明', '写清楚维度和坐标，别让想帮忙的人在岛上找你半小时。', 1],
        ['rule2_title', '规则 2 标题', '截图能省很多话'],
        ['rule2_desc', '规则 2 说明', '生电时序、地形落差、方块朝向，一张图比三段描述更准。', 1],
        ['rule3_title', '规则 3 标题', '认领就当回事'],
        ['rule3_desc', '规则 3 说明', '接了单尽量当天回一句。临时有事，退回来就好，别让信号一直亮着。', 1],
        ['rule4_title', '规则 4 标题', '报酬说在前面'],
        ['rule4_desc', '规则 4 说明', '悬赏、材料谁出，先在描述里讲好。帮忙是情分，不是欠谁的。', 1],
        ['notfor_label', '不适合 · 标签', '不适合发在这里'],
        ['notfor_text', '不适合 · 说明', '索要管理员权限、破坏性指令、账号与现金交易；服务器回档、崩溃、网络问题，直接找服主。遇到纠纷或举报，也请走服务器官方渠道。', 1],
      ],
    },
    {
      key: 'help_ticket',
      label: '工单',
      fields: [
        ['kicker', '页头眉题', '03 / PRIVATE LINE'],
        ['title', '页面标题', '私密工单'],
        ['intro', '页头引导语', '有些事，私下说。账号、权限、举报、纠纷，或者不想公开坐标的委托，只有你和运营组能看到。', 1],
        ['point1', '侧栏要点 1', '不进入公开大厅'],
        ['point2', '侧栏要点 2', '登录后可提交，回复也在这里看'],
        ['point3', '侧栏要点 3', '一般 24–48 小时内处理'],
        ['back', '侧栏返回链接', '公开的事，去求助大厅 →'],
        ['locked', '登录确认中', '正在确认登录状态…'],
        ['login', '去登录', '去登录'],
        ['gate_login', '未登录提示', '登录并激活账号后，才能提交私密工单。', 1],
        ['gate_activate', '未激活提示', '这个账号还没激活。先兑换邀请码，再来提交私密工单。', 1],
        ['login_activate', '去激活', '去激活账号'],
        ['label_title', '表单 · 标题', '标题'],
        ['hint_title', '表单 · 标题提示', '一句话说清'],
        ['ph_title', '表单 · 标题占位', '例：账号兑换了邀请码但没激活'],
        ['label_topic', '表单 · 类型', '类型'],
        ['label_body', '表单 · 详细说明', '详细说明'],
        ['ph_body', '表单 · 正文占位', '发生了什么、什么时候、你希望怎么解决。涉及账号或纠纷，请把时间线写清楚。', 1],
        ['label_contact', '表单 · 联系方式', '联系方式'],
        ['hint_contact', '表单 · 联系方式提示', '可选'],
        ['ph_contact', '表单 · 联系方式占位', 'QQ / 游戏 ID'],
        ['note', '表单 · 私密说明', '只有你和运营组能看到这条工单。'],
        ['submit', '表单 · 提交按钮', '提交工单'],
        ['mine_title', '我的工单标题', '我的工单'],
        ['mine_kicker', '我的工单英文', 'MY TICKETS'],
        ['reply_label', '运营回复标签', '运营回复'],
      ],
    },
    {
      key: 'help_labels',
      label: '标签',
      fields: [
        ['cat_all', '分类 · 不限', '不限'],
        ['cat_build', '分类 · 建筑', '建筑'],
        ['cat_tech', '分类 · 生电', '生电'],
        ['cat_mod', '分类 · 模组', '模组'],
        ['cat_supply', '分类 · 备货', '备货'],
        ['cat_other', '分类 · 其他', '其他'],
        ['status_all', '状态 · 全部', '全部'],
        ['status_open', '状态 · 等待认领', '等待认领'],
        ['status_claimed', '状态 · 处理中', '处理中'],
        ['status_solved', '状态 · 已解决', '已解决'],
        ['status_closed', '状态 · 已取消', '已取消'],
        ['urg_low', '紧急 · 不急', '不急'],
        ['urg_normal', '紧急 · 正常', '正常'],
        ['urg_high', '紧急 · 急', '急'],
        ['topic_account', '工单类型 · 账号权限', '账号·权限'],
        ['topic_game', '工单类型 · 游戏问题', '游戏问题'],
        ['topic_appeal', '工单类型 · 申诉纠纷', '申诉·纠纷'],
        ['topic_collab', '工单类型 · 合作委托', '合作·委托'],
        ['topic_other', '工单类型 · 其他', '其他'],
        ['ticket_open', '工单状态 · 待处理', '待处理'],
        ['ticket_doing', '工单状态 · 处理中', '处理中'],
        ['ticket_done', '工单状态 · 已完成', '已完成'],
        ['unit_signal', '单位 · 条信号', '条信号'],
        ['unit_help', '单位 · 条求助', '条求助'],
        ['unit_faq', '单位 · 条问答', '条问答'],
        ['empty_search_title', '空状态 · 搜索标题', '没有找到相关的求助'],
        ['empty_search_text', '空状态 · 搜索说明', '换个关键词试试，或者直接把你的问题发出来。', 1],
        ['empty_search_cta', '空状态 · 搜索按钮', '发出求助'],
        ['empty_search_reset', '空状态 · 搜索清除', '清除搜索'],
        ['empty_quiet_title', '空状态 · 无求助标题', '此刻，海边很安静'],
        ['empty_quiet_text', '空状态 · 无求助说明', '还没有人发出求助。如果你正卡在什么地方，可以成为第一个留下信号的人。', 1],
        ['empty_quiet_cta', '空状态 · 无求助按钮', '发出第一条求助'],
        ['empty_filter_title', '空状态 · 筛选标题', '这个筛选下没有信号'],
        ['empty_filter_text', '空状态 · 筛选说明', '换个类型或状态看看，也许你的问题也有人正在等。', 1],
        ['empty_filter_cta', '空状态 · 筛选按钮', '发出求助'],
        ['empty_filter_reset', '空状态 · 筛选清除', '清除筛选'],
        ['retry', '重新连接', '重新连接'],
        ['clear', '清除', '清除'],
        ['fallback_name', '默认称呼', '岛民'],
        ['fallback_title', '默认标题', '未命名求助'],
        ['card_aria', '卡片朗读前缀', '查看求助：'],
        ['detail_author', '详情 · 发起人', '发起人'],
        ['detail_status', '详情 · 状态', '状态'],
        ['detail_location', '详情 · 位置', '位置'],
        ['detail_reward', '详情 · 悬赏', '悬赏'],
        ['detail_helper', '详情 · 认领人', '认领人'],
        ['detail_created', '详情 · 发出时间', '发出时间'],
        ['detail_empty', '详情 · 无正文', '对方没有写详细说明。', 1],
        ['detail_kicker', '详情 · 英文后缀', 'SIGNAL DETAIL'],
        ['no_fill', '详情 · 未填写', '没有填写'],
        ['no_reward', '详情 · 无悬赏', '没有悬赏'],
        ['no_helper', '详情 · 无人认领', '还没有人认领'],
        ['contact_title', '详情 · 联系方式标题', '联系方式'],
        ['contact_login', '联系方式 · 未登录', '登录并激活账号、认领这单之后，才会看到对方留下的联系方式。', 1],
        ['contact_claim', '联系方式 · 未认领', '认领之后才能看到对方的联系方式。', 1],
        ['contact_loading', '联系方式 · 读取中', '正在读取联系方式…'],
        ['contact_fail', '联系方式 · 读取失败', '联系方式暂时读不出来，稍后再试。', 1],
        ['contact_none', '联系方式 · 未留', '对方没有留下联系方式，可以在游戏里直接碰头。', 1],
        ['act_login_claim', '操作 · 登录后认领', '登录后认领'],
        ['act_activate', '操作 · 先激活', '先激活账号'],
        ['act_claim', '操作 · 认领', '认领这单'],
        ['act_resolve', '操作 · 标记解决', '标记已解决'],
        ['act_cancel', '操作 · 撤回', '撤回求助'],
        ['act_cancel_confirm', '操作 · 确认撤回', '再点一次，确认撤回'],
        ['act_done', '操作 · 已解决提示', '这单已经解决'],
        ['act_close', '操作 · 关闭', '关闭'],
        ['act_processing', '操作 · 处理中', '处理中…'],
        ['toast_claim', '提示 · 已认领', '已认领，联系方式在详情里。'],
        ['toast_resolve', '提示 · 已解决', '已标记解决，谢谢提灯。'],
        ['toast_cancel', '提示 · 已撤回', '这条求助已撤回。'],
        ['toast_publish', '提示 · 发布成功', '求助已发出，灯会一直亮着。'],
        ['toast_ticket', '提示 · 工单成功', '私密工单已提交。'],
        ['toast_wiring', '提示 · 未接线', '求助站正在接线，暂时还不能发出求助。'],
        ['toast_wait', '提示 · 正在连接', '稍等，信号正在接通。'],
        ['toast_not_member', '提示 · 未激活', '账号还没激活，先在「账号」页兑换邀请码。'],
        ['form_ok', '发布 · 成功消息', '信号已发出，等岛民认领。'],
        ['form_not_member', '发布 · 未激活', '账号还没激活，不能发出求助。'],
        ['form_no_title', '发布 · 标题为空', '标题不能空着。'],
        ['form_short_body', '发布 · 正文过短', '详细说明再写几句，别让人只能猜。'],
        ['form_sending', '发布 · 发送中', '正在发出…'],
        ['ticket_not_member', '工单 · 未激活', '账号还没激活，不能提交工单。'],
        ['ticket_no_title', '工单 · 标题为空', '标题不能空着。'],
        ['ticket_short_body', '工单 · 正文过短', '详细说明再写几句。'],
        ['ticket_sending', '工单 · 提交中', '正在提交…'],
        ['ticket_ok', '工单 · 成功消息', '工单已提交，运营组会在这里回复。', 1],
        ['search_ph_hall', '搜索 · 大厅占位', '搜索求助'],
        ['search_ph_guide', '搜索 · 指南占位', '搜索问答'],
        ['search_prefix', '搜索状态 · 前缀', '搜索「'],
        ['search_suffix', '搜索状态 · 后缀', '」'],
        ['search_open', '搜索 · 打开', '打开搜索'],
        ['search_close', '搜索 · 关闭', '关闭搜索'],
        ['account_login', '账号 · 未登录', '登录'],
        ['account_logged', '账号 · 已登录', '已登录'],
        ['account_suffix', '账号 · 后缀', ' · 账号'],
        ['time_now', '时间 · 刚刚', '刚刚'],
        ['time_min', '时间 · 分钟', '分钟前'],
        ['time_hour', '时间 · 小时', '小时前'],
        ['time_day', '时间 · 天', '天前'],
        ['wiring_title', '异常 · 未接线标题', '求助站正在接线'],
        ['wiring_text', '异常 · 未接线说明', '灯已经挂上，线路还在接。稍后再来看看，或者先去社区找我们。', 1],
        ['offline_title', '异常 · 断网标题', '信号没有接通'],
        ['offline_text', '异常 · 断网说明', '网络开小差了。刷新一次，或者稍后再来。', 1],
        ['err_not_member', '错误 · 未激活', '账号还没激活，先去「账号」页兑换邀请码。', 1],
        ['err_not_auth', '错误 · 登录过期', '登录状态过期了，重新登录再试。'],
        ['err_own', '错误 · 自己发的', '这是你自己发出的求助，不能认领。', 1],
        ['err_not_open', '错误 · 状态已变', '这条刚被处理过，刷新看看最新状态。', 1],
        ['err_forbidden', '错误 · 无权限', '你没有权限做这个操作。'],
        ['err_schema', '错误 · 未建表', '求助站还没接上数据库，联系管理员跑一下 supabase/phase10.sql。', 1],
        ['err_rls', '错误 · 行级权限', '没有权限，确认账号已经激活。'],
        ['err_generic', '错误 · 兜底', '操作没成功，稍后再试。'],
      ],
    },
  ];

  /* ---------- 状态 ---------- */

  let helpRows = [];
  let ticketRows = [];
  let profileMap = {};
  let helpError = '';
  let ticketError = '';
  let hFilter = 'all';
  let tFilter = 'all';
  let hq = '';
  let tq = '';
  let copyValues = {};
  let copyGroup = 'help_shared';
  let copyError = '';

  const fmt = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
      ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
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
      timer = setTimeout(() => el.classList.remove('on'), 2400);
    };
  })();

  const explain = (error, what) => {
    if (!error) return '';
    const msg = String(error.message || error);
    if (error.code === '42P01' || /schema cache|Could not find the table|relation .* does not exist/i.test(msg)) {
      return what + '数据表还没创建：先在 Supabase 执行 supabase/phase10.sql。';
    }
    if (error.code === '42501' || /permission denied/i.test(msg)) {
      return what + '权限不足：先执行 supabase/phase10.sql 补齐授权。';
    }
    return '加载' + what + '失败：' + msg;
  };

  const setNotice = (sel, text) => {
    const el = $(sel);
    if (!el) return;
    el.hidden = !text;
    el.textContent = text || '';
  };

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
    await loadAll();
  }

  const loadAll = async () => {
    await Promise.all([loadHelp(), loadTickets(), loadCopy()]);
  };

  /* ---------- 求助大厅 ---------- */

  const loadHelp = async () => {
    const { data, error } = await sb
      .from('help_requests')
      .select('id,user_id,author_name,title,body,category,urgency,status,helper_name,claimed_at,solved_at,created_at')
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) {
      helpRows = [];
      helpError = explain(error, '求助');
    } else {
      helpRows = Array.isArray(data) ? data : [];
      helpError = '';
    }
    $('#countHelp').textContent = helpRows.length;
    renderHelp();
  };

  const filteredHelp = () => helpRows.filter((r) => {
    if (hFilter !== 'all' && r.status !== hFilter) return false;
    if (!hq) return true;
    return (String(r.title || '') + ' ' + String(r.author_name || '') + ' ' + String(r.body || ''))
      .toLowerCase().includes(hq);
  });

  const helpCard = (r) => {
    const meta = [
      r.author_name || '岛民',
      HCAT[r.category] || r.category || '其他',
      HURG[r.urgency] || '',
      fmt(r.created_at),
    ].filter(Boolean).join(' · ');
    const canAct = r.status === 'open' || r.status === 'claimed';
    return '<article class="hcard">' +
      '<div class="hcard-top">' +
        '<div><b>' + esc(r.title) + '</b><div class="hcard-meta">' + esc(meta) + '</div></div>' +
        '<span class="pill st-' + esc(r.status) + '">' + esc(HSTATUS[r.status] || r.status) + '</span>' +
      '</div>' +
      (r.body ? '<p>' + esc(r.body) + '</p>' : '') +
      (r.helper_name ? '<div class="hcard-meta">认领：' + esc(r.helper_name) + '</div>' : '') +
      '<div class="hcard-ops">' +
        '<button type="button" data-act="contact" data-id="' + esc(r.id) + '">联系方式</button>' +
        (canAct
          ? '<button type="button" data-act="resolve" data-id="' + esc(r.id) + '">标记解决</button>' +
            '<button type="button" class="danger" data-act="cancel" data-id="' + esc(r.id) + '">取消</button>'
          : '') +
      '</div>' +
    '</article>';
  };

  const renderHelp = () => {
    const rows = filteredHelp();
    $('#helpList').innerHTML = rows.map(helpCard).join('');
    const empty = $('#helpEmpty');
    empty.hidden = rows.length > 0 || !!helpError;
    empty.textContent = helpRows.length ? '没有符合条件的求助。' : '还没有求助。';
    setNotice('#helpNotice', helpError);
  };

  $('#helpFilters').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-hstatus]');
    if (!btn) return;
    hFilter = btn.dataset.hstatus;
    $$('#helpFilters button').forEach((b) => b.classList.toggle('is-on', b === btn));
    renderHelp();
  });

  $('#helpSearch').addEventListener('input', (e) => {
    hq = e.target.value.trim().toLowerCase();
    renderHelp();
  });

  $('#helpList').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.dataset.id;
    const row = helpRows.find((r) => r.id === id);
    if (!row) return;

    if (btn.dataset.act === 'contact') {
      btn.disabled = true;
      const { data, error } = await sb.rpc('help_contact', { p_id: id });
      btn.disabled = false;
      if (error) {
        statusbar(explain(error, '求助'));
        return;
      }
      const dlg = $('#contactDlg');
      $('#contactText').textContent = data || '对方没有留联系方式。';
      if (!dlg.open) {
        if (typeof dlg.showModal === 'function') dlg.showModal();
        else window.alert($('#contactText').textContent);
      }
      return;
    }

    const isResolve = btn.dataset.act === 'resolve';
    const ok = window.confirm(isResolve
      ? '把「' + row.title + '」标记为已解决？'
      : '取消「' + row.title + '」？取消后不会出现在公开大厅。');
    if (!ok) return;

    btn.disabled = true;
    const { error } = await sb.rpc(isResolve ? 'help_resolve' : 'help_cancel', { p_id: id });
    btn.disabled = false;
    if (error) {
      statusbar(explain(error, '求助'));
      return;
    }
    statusbar(isResolve ? '已标记为已解决' : '已取消');
    await loadHelp();
  });

  /* ---------- 私密工单 ---------- */

  const loadTickets = async () => {
    const { data, error } = await sb
      .from('tickets')
      .select('id,user_id,title,body,kind,status,reply,created_at,updated_at')
      .order('created_at', { ascending: false })
      .limit(300);
    if (error) {
      ticketRows = [];
      ticketError = explain(error, '工单');
      renderTickets();
      return;
    }
    ticketRows = Array.isArray(data) ? data : [];
    ticketError = '';

    const ids = Array.from(new Set(ticketRows.map((t) => t.user_id).filter(Boolean)));
    if (ids.length) {
      const { data: profs } = await sb.from('profiles').select('id,nickname').in('id', ids);
      profileMap = {};
      (profs || []).forEach((p) => { profileMap[p.id] = p.nickname || ''; });
    } else {
      profileMap = {};
    }
    $('#countTickets').textContent = ticketRows.length;
    renderTickets();
  };

  const requester = (id) => profileMap[id] || (id ? '岛民 ' + String(id).slice(0, 6) : '岛民');

  const filteredTickets = () => ticketRows.filter((t) => {
    if (tFilter !== 'all' && t.status !== tFilter) return false;
    if (!tq) return true;
    return (String(t.title || '') + ' ' + String(t.body || '') + ' ' + requester(t.user_id) + ' ' + String(t.id || ''))
      .toLowerCase().includes(tq);
  });

  const ticketCard = (t) => {
    const options = Object.keys(TSTATUS).map((v) =>
      '<option value="' + v + '"' + (v === t.status ? ' selected' : '') + '>' + TSTATUS[v] + '</option>'
    ).join('');
    return '<details class="tcard" data-id="' + esc(t.id) + '">' +
      '<summary>' +
        '<span class="tcard-title"><b>' + esc(t.title) + '</b>' +
          '<small>' + esc(requester(t.user_id)) + ' · ' + esc(TKIND[t.kind] || t.kind || '求助') +
          ' · ' + esc(fmt(t.created_at)) + '</small></span>' +
        '<span class="pill st-' + esc(t.status) + '">' + esc(TSTATUS[t.status] || t.status) + '</span>' +
      '</summary>' +
      '<div class="tcard-body">' +
        (t.body ? '<p>' + esc(t.body) + '</p>' : '') +
        '<div class="ticket-form">' +
          '<label><span>状态</span><select data-tsel>' + options + '</select></label>' +
          '<label><span>回复（用户能看到）</span>' +
            '<textarea data-treply placeholder="写点处理结果…">' + esc(t.reply || '') + '</textarea></label>' +
          '<div><button class="btn-primary" type="button" data-save>保存</button></div>' +
        '</div>' +
      '</div>' +
    '</details>';
  };

  const renderTickets = () => {
    const rows = filteredTickets();
    $('#ticketList').innerHTML = rows.map(ticketCard).join('');
    const empty = $('#ticketEmpty');
    empty.hidden = rows.length > 0 || !!ticketError;
    empty.textContent = ticketRows.length ? '没有符合条件的工单。' : '还没有工单。';
    setNotice('#ticketNotice', ticketError);
  };

  $('#ticketFilters').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-tstatus]');
    if (!btn) return;
    tFilter = btn.dataset.tstatus;
    $$('#ticketFilters button').forEach((b) => b.classList.toggle('is-on', b === btn));
    renderTickets();
  });

  $('#ticketSearch').addEventListener('input', (e) => {
    tq = e.target.value.trim().toLowerCase();
    renderTickets();
  });

  $('#ticketList').addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-save]');
    if (!btn) return;
    const card = btn.closest('.tcard');
    if (!card) return;
    const status = card.querySelector('[data-tsel]').value;
    const reply = card.querySelector('[data-treply]').value.trim();
    btn.disabled = true;
    btn.textContent = '保存中…';
    const { error } = await sb.from('tickets').update({ status, reply: reply || null }).eq('id', card.dataset.id);
    btn.disabled = false;
    btn.textContent = '保存';
    if (error) {
      setNotice('#ticketNotice', explain(error, '工单'));
      statusbar('工单保存失败');
      return;
    }
    setNotice('#ticketNotice', '');
    statusbar('工单已更新');
    await loadTickets();
  });

  /* ---------- 文案 ---------- */

  const loadCopy = async () => {
    const keys = COPY_GROUPS.map((g) => g.key);
    const { data, error } = await sb.from('settings').select('key,value').in('key', keys);
    copyValues = {};
    COPY_GROUPS.forEach((g) => {
      const row = !error && Array.isArray(data) ? data.find((r) => r.key === g.key) : null;
      const saved = row && row.value && typeof row.value === 'object' ? row.value : {};
      const merged = {};
      g.fields.forEach((f) => {
        merged[f[0]] = saved[f[0]] !== undefined && saved[f[0]] !== null ? saved[f[0]] : f[2];
      });
      copyValues[g.key] = merged;
    });
    copyError = error ? explain(error, '文案') : '';
    renderCopy();
  };

  const renderCopy = () => {
    const group = COPY_GROUPS.find((g) => g.key === copyGroup) || COPY_GROUPS[0];
    copyGroup = group.key;
    $('#copyTabs').innerHTML = COPY_GROUPS.map((g) =>
      '<button type="button" data-copy-group="' + g.key + '" class="' +
      (g.key === group.key ? 'is-on' : '') + '">' + g.label + '</button>'
    ).join('');
    const values = copyValues[group.key] || {};
    $('#copyForm').innerHTML =
      '<div class="copy-fields">' +
      group.fields.map((f) => {
        const v = values[f[0]] != null ? values[f[0]] : f[2];
        const field = f[3]
          ? '<textarea data-copy-field="' + f[0] + '" rows="3">' + esc(v) + '</textarea>'
          : '<input data-copy-field="' + f[0] + '" type="text" value="' + esc(v) + '">';
        return '<label class="copy-field"><span>' + esc(f[1]) + '</span>' + field + '</label>';
      }).join('') +
      '</div><div class="copy-actions"><button class="btn-primary" type="submit">保存文案</button><span class="copy-state"></span></div>';
    setNotice('#copyNotice', copyError);
  };

  $('#copyTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-copy-group]');
    if (!btn) return;
    copyGroup = btn.dataset.copyGroup;
    renderCopy();
  });

  $('#copyForm').addEventListener('input', (e) => {
    const el = e.target.closest('[data-copy-field]');
    if (!el) return;
    if (!copyValues[copyGroup]) copyValues[copyGroup] = {};
    copyValues[copyGroup][el.dataset.copyField] = el.value;
  });

  $('#copyForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const group = COPY_GROUPS.find((g) => g.key === copyGroup);
    if (!group) return;
    const value = {};
    $$('#copyForm [data-copy-field]').forEach((el) => {
      value[el.dataset.copyField] = el.value.trim();
    });
    const btn = $('#copyForm button[type="submit"]');
    btn.disabled = true;
    btn.textContent = '保存中…';
    const { error } = await sb.from('settings').upsert(
      { key: group.key, value, note: '求助站文案' },
      { onConflict: 'key' }
    );
    btn.disabled = false;
    btn.textContent = '保存文案';
    if (error) {
      setNotice('#copyNotice', explain(error, '文案'));
      statusbar('文案保存失败');
      return;
    }
    try { localStorage.removeItem('bz:data:settings?select=key,value'); } catch (err) { /* ignore */ }
    copyValues[group.key] = value;
    setNotice('#copyNotice', '');
    statusbar('文案已保存');
    const state = $('#copyForm .copy-state');
    if (state) state.textContent = '已保存 · ' + fmt(new Date().toISOString());
  });

  /* ---------- 导航 ---------- */

  const VIEW_META = {
    help: ['求助大厅', '公开求助 · 认领与状态流转'],
    tickets: ['私密工单', '只有运营组可见 · 状态与回复'],
    copy: ['文案', '求助站页面上的文字，留空则使用默认文案'],
  };

  const setTab = (next) => {
    $$('#sideNav button').forEach((b) => b.classList.toggle('is-on', b.dataset.tab === next));
    $('#viewHelp').hidden = next !== 'help';
    $('#viewTickets').hidden = next !== 'tickets';
    $('#viewCopy').hidden = next !== 'copy';
    const meta = VIEW_META[next] || VIEW_META.help;
    $('#viewTitle').textContent = meta[0];
    $('#viewSub').textContent = meta[1];
  };

  $$('#sideNav button').forEach((b) => {
    b.addEventListener('click', () => setTab(b.dataset.tab));
  });

  $('#refreshBtn').addEventListener('click', async () => {
    const btn = $('#refreshBtn');
    btn.disabled = true;
    btn.textContent = '刷新中…';
    await loadAll();
    btn.disabled = false;
    btn.textContent = '刷新';
    statusbar('已刷新');
  });

  start().catch((err) => {
    panel('login');
    say('启动失败：' + (err && err.message ? err.message : err));
  });
})();
