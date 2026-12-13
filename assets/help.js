/* ============================================================
   白鹭洲 · 副站「求助站」
   数据读写 / 筛选 / 发布 / 认领 / 详情 / 入场动效
   无依赖，尊重 prefers-reduced-motion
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
  const API = String(cfg.url || '').replace(/\/$/, '');
  const KEY = cfg.anonKey || '';
  const configured = !!(API && KEY);

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const COLS = [
    'id', 'user_id', 'author_name', 'title', 'body', 'category', 'urgency',
    'reward', 'location', 'status', 'helper_id', 'helper_name', 'claimed_at',
    'solved_at', 'created_at', 'updated_at',
  ].join(',');

  // 工单化字段是 phase18 才加的，单独拼；读不到就退回 COLS，页面照常
  const EXTRA_COLS = ',ticket_no,priority,rating,rating_note';

  const PRIORITY = { 1: '低', 2: '普通', 3: '高', 4: '紧急' };

  const HEADERS = {
    apikey: KEY,
    Authorization: 'Bearer ' + KEY,
    Accept: 'application/json',
  };

  const CATS = {
    build: '建筑',
    tech: '生电',
    mod: '模组',
    supply: '备货',
    other: '其他',
  };

  const STATUS = {
    open: '等待认领',
    claimed: '处理中',
    solved: '已解决',
    closed: '已取消',
  };

  const TOPICS = {
    account: '账号·权限',
    game: '游戏问题',
    appeal: '申诉·纠纷',
    collab: '合作·委托',
    other: '其他',
  };

  const TICKET_STATUS = {
    open: '待处理',
    doing: '处理中',
    done: '已完成',
  };

  /* 后台可改的文案；还没加载完时先用页面默认值 */
  const copy = (key, fallback) =>
    (window.BZHelpCopy && window.BZHelpCopy.get(key, fallback)) || fallback;

  const applyCopyLabels = () => {
    CATS.build = copy('help_labels.cat_build', CATS.build);
    CATS.tech = copy('help_labels.cat_tech', CATS.tech);
    CATS.mod = copy('help_labels.cat_mod', CATS.mod);
    CATS.supply = copy('help_labels.cat_supply', CATS.supply);
    CATS.other = copy('help_labels.cat_other', CATS.other);

    STATUS.open = copy('help_labels.status_open', STATUS.open);
    STATUS.claimed = copy('help_labels.status_claimed', STATUS.claimed);
    STATUS.solved = copy('help_labels.status_solved', STATUS.solved);
    STATUS.closed = copy('help_labels.status_closed', STATUS.closed);

    TOPICS.account = copy('help_labels.topic_account', TOPICS.account);
    TOPICS.game = copy('help_labels.topic_game', TOPICS.game);
    TOPICS.appeal = copy('help_labels.topic_appeal', TOPICS.appeal);
    TOPICS.collab = copy('help_labels.topic_collab', TOPICS.collab);
    TOPICS.other = copy('help_labels.topic_other', TOPICS.other);

    TICKET_STATUS.open = copy('help_labels.ticket_open', TICKET_STATUS.open);
    TICKET_STATUS.doing = copy('help_labels.ticket_doing', TICKET_STATUS.doing);
    TICKET_STATUS.done = copy('help_labels.ticket_done', TICKET_STATUS.done);
  };

  const state = {
    items: [],
    status: 'all',
    cat: 'all',
    session: null,
    profile: null,
    member: false,
    loading: true,
    wired: configured,
    activeId: null,
    contacts: Object.create(null),
    seenStats: false,
    board: new URLSearchParams(location.search).get('view') === 'board',
    q: (new URLSearchParams(location.search).get('q') || '').trim(),
  };

  const page = {
    isHall: !!$('#hrList'),
    isGuide: !!$('[data-faq-list]'),
    isTicket: !!$('#ticketForm'),
    isCover: document.body.classList.contains('page-cover'),
  };

  /* 后台文案静默刷新后，把依赖文案的动态部分重新贴一遍 */
  document.addEventListener('bz:helpcopy', () => {
    applyCopyLabels();
    if (page.isHall && !state.loading) {
      renderStats();
      renderList();
    }
  });

  /* ---------- 工具 ---------- */

  const clean = (v) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();

  const relTime = (iso) => {
    const t = new Date(iso).getTime();
    if (!Number.isFinite(t)) return '';
    const diff = Math.max(0, Date.now() - t);
    const min = Math.floor(diff / 60000);
    if (min < 1) return copy('help_labels.time_now', '刚刚');
    if (min < 60) return min + ' ' + copy('help_labels.time_min', '分钟前');
    const hour = Math.floor(min / 60);
    if (hour < 24) return hour + ' ' + copy('help_labels.time_hour', '小时前');
    const day = Math.floor(hour / 24);
    if (day < 8) return day + ' ' + copy('help_labels.time_day', '天前');
    const d = new Date(t);
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  };

  const fullTime = (iso) => {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return '';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' +
      String(d.getDate()).padStart(2, '0') + ' ' +
      String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  };

  const initialOf = (name) => {
    const s = String(name || '').trim();
    return s ? s.slice(0, 1) : '·';
  };

  const avgText = () => {
    const rows = state.items.filter((r) => r.claimed_at);
    if (!rows.length) return '—';
    const total = rows.reduce((sum, r) => {
      const a = new Date(r.created_at).getTime();
      const b = new Date(r.claimed_at).getTime();
      return sum + (Number.isFinite(a) && Number.isFinite(b) ? Math.max(0, b - a) : 0);
    }, 0);
    const ms = total / rows.length;
    const hour = ms / 3600000;
    if (hour < 1) return Math.max(1, Math.round(ms / 60000)) + 'm';
    if (hour < 24) return hour.toFixed(1).replace(/\.0$/, '') + 'h';
    return (hour / 24).toFixed(1).replace(/\.0$/, '') + 'd';
  };

  const friendlyError = (msg) => {
    const s = String(msg || '');
    if (/not-member/.test(s)) return copy('help_labels.err_not_member', '账号还没激活，先去「账号」页兑换邀请码。');
    if (/not-authenticated/.test(s)) return copy('help_labels.err_not_auth', '登录状态过期了，重新登录再试。');
    if (/own-request/.test(s)) return copy('help_labels.err_own', '这是你自己发出的求助，不能认领。');
    if (/not-open/.test(s)) return copy('help_labels.err_not_open', '这条刚被处理过，刷新看看最新状态。');
    if (/forbidden/.test(s)) return copy('help_labels.err_forbidden', '你没有权限做这个操作。');
    if (/PGRST205|42P01|schema cache|Could not find the table|relation .* does not exist/i.test(s)) {
      return copy('help_labels.err_schema', '求助站还没接上数据库，联系管理员跑一下 supabase/phase10.sql。');
    }
    if (/row-level security|permission denied/i.test(s)) return copy('help_labels.err_rls', '没有权限，确认账号已经激活。');
    return s || copy('help_labels.err_generic', '操作没成功，稍后再试。');
  };

  /* ---------- 数字 / 统计 ---------- */

  const setStat = (name, value, animate) => {
    const el = $('[data-stat="' + name + '"]');
    if (!el) return;
    if (typeof value !== 'number') {
      el.textContent = value;
      el.classList.toggle('is-placeholder', value === '—');
      return;
    }
    el.classList.remove('is-placeholder');
    if (!animate || reduce) {
      el.textContent = String(value);
      return;
    }
    const from = 0;
    const t0 = performance.now();
    const dur = 700;
    const step = (now) => {
      const p = Math.min((now - t0) / dur, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(from + (value - from) * eased));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  const renderStats = () => {
    const count = (s) => state.items.filter((r) => r.status === s).length;
    setStat('open', count('open'), !state.seenStats);
    setStat('claimed', count('claimed'), !state.seenStats);
    setStat('solved', count('solved'), !state.seenStats);
    setStat('response', avgText());
    setStat('all', state.items.length, !state.seenStats);
    state.seenStats = true;

    $$('[data-status-count]').forEach((el) => {
      const n = count(el.dataset.statusCount);
      el.textContent = n ? String(n) : '';
    });
  };

  /* ---------- 列表 ---------- */

  const statusPill = (s) => '<span class="hr-status is-' + esc(s) + '"><i></i>' + esc(STATUS[s] || s) + '</span>';

  const cardHtml = (it) => {
    const title = clean(it.title) || copy('help_labels.fallback_title', '未命名求助');
    const author = clean(it.author_name) || copy('help_labels.fallback_name', '岛民');
    const body = clean(it.body);
    const cat = CATS[it.category] || '其他';
    const urgent = it.urgency === 'high'
      ? '<span class="hr-urgent">' + esc(copy('help_labels.urg_high', '急')) + '</span>'
      : '';
    const loc = it.location ? '<span class="hr-loc">' + esc(clean(it.location)) + '</span>' : '';
    const reward = it.reward ? '<span class="hr-reward">' + esc(clean(it.reward)) + '</span>' : '';
    const ticket = it.ticket_no ? '<span class="hr-ticket">' + esc(it.ticket_no) + '</span>' : '';
    const pri = Number(it.priority) >= 4
      ? '<span class="hr-pri is-4">' + esc(copy('help_labels.pri_urgent', '紧急')) + '</span>'
      : Number(it.priority) === 3
        ? '<span class="hr-pri is-3">' + esc(copy('help_labels.pri_high', '高优')) + '</span>'
        : '';
    return '<article class="hr-card' + (it.status === 'solved' ? ' is-solved' : '') + '"' +
      ' data-id="' + esc(it.id) + '" tabindex="0" role="button"' +
      ' aria-label="' + esc(copy('help_labels.card_aria', '查看求助：') + title) + '">' +
      '<div class="hr-top">' +
        statusPill(it.status) +
        ticket +
        '<span class="hr-cat">' + esc(cat) + '</span>' +
        urgent +
        pri +
        '<time class="hr-time" datetime="' + esc(it.created_at) + '" title="' + esc(fullTime(it.created_at)) + '">' + esc(relTime(it.created_at)) + '</time>' +
      '</div>' +
      '<h3 class="hr-title">' + esc(title) + '</h3>' +
      '<p class="hr-excerpt">' + esc(body) + '</p>' +
      '<div class="hr-foot">' +
        '<span class="hr-who"><i class="hr-ava" aria-hidden="true">' + esc(initialOf(author)) + '</i>' + esc(author) + '</span>' +
        loc + reward +
        '<span class="hr-go" aria-hidden="true">→</span>' +
      '</div>' +
    '</article>';
  };

  const matchQuery = (it) => {
    const q = state.q.trim().toLowerCase();
    if (!q) return true;
    const hay = [
      it.title, it.body, it.author_name, it.location, it.reward,
      CATS[it.category],
    ].join(' ').toLowerCase();
    return hay.includes(q);
  };

  const filtered = () => state.items.filter((it) => {
    if (state.status !== 'all' && it.status !== state.status) return false;
    if (state.cat !== 'all' && it.category !== state.cat) return false;
    return matchQuery(it);
  });

  const faqItems = () => $$('[data-faq-list] .faq-item');

  const faqMatches = () => {
    const q = state.q.trim().toLowerCase();
    if (!q) return faqItems().length;
    return faqItems().filter((el) => el.textContent.toLowerCase().includes(q)).length;
  };

  const paintFaq = () => {
    const q = state.q.trim().toLowerCase();
    let shown = 0;
    faqItems().forEach((el) => {
      const hit = !q || el.textContent.toLowerCase().includes(q);
      el.hidden = !hit;
      if (hit) shown += 1;
    });
    const empty = $('[data-faq-empty]');
    if (empty) empty.hidden = !q || shown > 0;
  };

  const updateSearchUi = () => {
    const box = $('[data-search-state]');
    if (!box) return;
    const q = state.q.trim();
    if (!q) {
      box.hidden = true;
      return;
    }
    const reqs = filtered().length;
    box.hidden = false;
    const qEl = $('[data-search-q]');
    const countEl = $('[data-search-count]');
    const guide = $('[data-search-guide]');
    if (qEl) qEl.textContent = q;
    if (countEl) countEl.textContent = String(reqs);
    if (guide) guide.href = '/help/guide/?q=' + encodeURIComponent(q);
  };

  const paintGuideSearch = () => {
    const box = $('[data-guide-search]');
    if (!box) return;
    const q = state.q.trim();
    if (!q) {
      box.hidden = true;
      return;
    }
    box.hidden = false;
    const count = faqMatches();
    const qEl = $('[data-guide-q]');
    const countEl = $('[data-guide-count]');
    const link = box.querySelector('.search-guide');
    if (qEl) qEl.textContent = q;
    if (countEl) countEl.textContent = String(count);
    if (link) link.href = '/help/hall/?q=' + encodeURIComponent(q);
  };

  const emptyEls = () => ({
    box: $('#hallEmpty'),
    list: $('#hrList'),
    title: $('[data-empty-title]'),
    text: $('[data-empty-text]'),
    primary: $('#hallEmpty [data-open-publish]'),
    reset: $('[data-reset-filter]'),
  });

  const showEmpty = (opts) => {
    const el = emptyEls();
    if (!el.box) return;
    state.loading = false;
    if (el.list) el.list.hidden = true;
    el.box.hidden = false;
    if (el.title) el.title.textContent = opts.title;
    if (el.text) el.text.textContent = opts.text;
    if (el.primary) {
      el.primary.hidden = opts.publish === false;
      el.primary.textContent = opts.cta || copy('help_labels.empty_quiet_cta', '发出第一条求助');
    }
    if (el.reset) {
      el.reset.hidden = opts.reset !== true;
      el.reset.textContent = opts.resetLabel || copy('help_labels.empty_filter_reset', '清除筛选');
      delete el.reset.dataset.retry;
    }
  };

  const showRetry = (title, text) => {
    showEmpty({ title, text, publish: false, reset: false });
    const el = emptyEls();
    if (!el.reset) return;
    el.reset.hidden = false;
    el.reset.textContent = copy('help_labels.retry', '重新连接');
    el.reset.dataset.retry = '1';
  };

  /* ---------- 看板 ----------
     同一批数据换个排法：三列按状态摆，列内按优先级往下掉。
     列表和看板共用卡片点击，点开都是同一个详情弹层。 */

  const BOARD_COLS = [
    { key: 'open', label: '等待认领' },
    { key: 'claimed', label: '处理中' },
    { key: 'solved', label: '已解决' },
  ];

  const boardCard = (it) => {
    const title = clean(it.title) || copy('help_labels.fallback_title', '未命名求助');
    const author = clean(it.author_name) || copy('help_labels.fallback_name', '岛民');
    const pri = Number(it.priority) || 2;
    const helper = it.status !== 'open' && clean(it.helper_name)
      ? '<span class="hr-loc">' + esc(clean(it.helper_name)) + '</span>' : '';
    return '<article class="hr-card is-board" data-id="' + esc(it.id) + '" tabindex="0" role="button"' +
      ' data-pri="' + pri + '">' +
      '<div class="hr-top">' +
        (it.ticket_no ? '<span class="hr-ticket">' + esc(it.ticket_no) + '</span>' : '<span class="hr-cat">' + esc(CATS[it.category] || '其他') + '</span>') +
        (pri >= 4 ? '<span class="hr-pri is-4">紧急</span>' : pri === 3 ? '<span class="hr-pri is-3">高优</span>' : '') +
        '<time class="hr-time">' + esc(relTime(it.created_at)) + '</time>' +
      '</div>' +
      '<h3 class="hr-title">' + esc(title) + '</h3>' +
      '<div class="hr-foot">' +
        '<span class="hr-who"><i class="hr-ava" aria-hidden="true">' + esc(initialOf(author)) + '</i>' + esc(author) + '</span>' +
        helper +
        '<span class="hr-go" aria-hidden="true">→</span>' +
      '</div>' +
    '</article>';
  };

  const renderBoard = (box, rows) => {
    if (!box) return;
    box.innerHTML = BOARD_COLS.map((col) => {
      const items = rows
        .filter((r) => r.status === col.key)
        .sort((a, b) => (Number(b.priority) || 2) - (Number(a.priority) || 2));
      return '<section class="hb-col" data-col="' + col.key + '">' +
        '<header><b>' + esc(col.label) + '</b><span>' + items.length + '</span></header>' +
        '<div class="hb-body">' +
          (items.length ? items.map(boardCard).join('') : '<p class="hb-empty">空着</p>') +
        '</div>' +
      '</section>';
    }).join('');
  };

  const paintBoardToggle = () => {
    $$('[data-hview]').forEach((btn) => {
      const on = (btn.dataset.hview === 'board') === state.board;
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', String(on));
    });
  };

  const renderList = () => {
    if (state.loading) return;
    if (!state.wired && !state.items.length) return;
    const el = emptyEls();
    const list = el.list;
    if (!list) return;

    const rows = filtered();
    const board = $('#hrBoard');

    // 看板模式：列表让位，三列铺开
    if (state.board) {
      if (list) list.hidden = true;
      if (el.box) el.box.hidden = true;
      if (board) {
        board.hidden = false;
        renderBoard(board, rows);
      }
      paintBoardToggle();
      updateSearchUi();
      return;
    }
    if (board) board.hidden = true;
    paintBoardToggle();

    if (!rows.length) {
      if (state.q.trim()) {
        showEmpty({
          title: copy('help_labels.empty_search_title', '没有找到相关的求助'),
          text: copy('help_labels.empty_search_text', '换个关键词试试，或者直接把你的问题发出来。'),
          cta: copy('help_labels.empty_search_cta', '发出求助'),
          reset: true,
          resetLabel: copy('help_labels.empty_search_reset', '清除搜索'),
        });
      } else if (!state.items.length) {
        showEmpty({
          title: copy('help_labels.empty_quiet_title', '此刻，海边很安静'),
          text: copy('help_labels.empty_quiet_text', '还没有人发出求助。如果你正卡在什么地方，可以成为第一个留下信号的人。'),
          cta: copy('help_labels.empty_quiet_cta', '发出第一条求助'),
        });
      } else {
        showEmpty({
          title: copy('help_labels.empty_filter_title', '这个筛选下没有信号'),
          text: copy('help_labels.empty_filter_text', '换个类型或状态看看，也许你的问题也有人正在等。'),
          cta: copy('help_labels.empty_filter_cta', '发出求助'),
          reset: true,
          resetLabel: copy('help_labels.empty_filter_reset', '清除筛选'),
        });
      }
      updateSearchUi();
      return;
    }

    if (el.box) el.box.hidden = true;
    list.hidden = false;
    list.innerHTML = rows.map(cardHtml).join('');
    updateSearchUi();
  };

  /* ---------- 读取数据 ---------- */

  /* 公开求助列表做一层本地缓存：先用上次的快照亮页面，后台再静默刷新。
     只缓存大厅公开列表，不含任何账号或私密工单数据。 */
  const HALL_CACHE_KEY = 'bz:help:hall:v1';
  const HALL_CACHE_TTL = 5 * 60 * 1000;
  const readHallCache = () => {
    try {
      const raw = localStorage.getItem(HALL_CACHE_KEY);
      if (!raw) return null;
      const box = JSON.parse(raw);
      if (!box || !Array.isArray(box.rows)) return null;
      return { rows: box.rows, t: Number(box.t) || 0 };
    } catch (e) {
      return null;
    }
  };
  const writeHallCache = (rows) => {
    try {
      localStorage.setItem(HALL_CACHE_KEY, JSON.stringify({ t: Date.now(), rows }));
    } catch (e) {
      /* 容量满了就放弃缓存，不影响正常渲染 */
    }
  };

  const loadRequests = async () => {
    if (!page.isHall) return;
    if (!configured) {
      state.loading = false;
      state.wired = false;
      showRetry(
        copy('help_labels.wiring_title', '求助站正在接线'),
        copy('help_labels.wiring_text', '灯已经挂上，线路还在接。稍后再来看看，或者先去社区找我们。')
      );
      return;
    }

    const cached = readHallCache();
    const cacheFresh = !!(cached && Date.now() - cached.t < HALL_CACHE_TTL);
    if (cached && cached.rows.length) {
      state.items = cached.rows;
      state.loading = false;
      state.wired = true;
      renderStats();
      renderList();
    }

    try {
      const tail = '&status=in.(open,claimed,solved)&order=created_at.desc&limit=80';
      const opt = { headers: HEADERS, cache: 'no-store', priority: cacheFresh ? 'low' : 'auto' };
      let res = await fetch(
        API + '/rest/v1/help_requests?select=' + COLS + EXTRA_COLS + tail,
        opt
      );
      // 400 基本就是没跑 phase18：工单列还不存在，退回基础字段
      if (res.status === 400) {
        res = await fetch(API + '/rest/v1/help_requests?select=' + COLS + tail, opt);
      }

      if (!res.ok) {
        const raw = await res.text();
        if (res.status === 404 || /PGRST205/.test(raw)) {
          state.loading = false;
          state.wired = false;
          showRetry(
            copy('help_labels.wiring_title', '求助站正在接线'),
            copy('help_labels.wiring_text', '灯已经挂上，线路还在接。稍后再来看看，或者先去社区找我们。')
          );
          return;
        }
        throw new Error('HTTP ' + res.status);
      }

      const rows = await res.json();
      state.items = Array.isArray(rows) ? rows : [];
      state.loading = false;
      state.wired = true;
      if (state.items.length) writeHallCache(state.items);
      renderStats();
      renderList();
    } catch (err) {
      console.warn('[求助站] 读取失败', err);
      if (cached && cached.rows.length) {
        // 网络没接通就继续用上次的快照，不把已经亮起来的大厅清空
        state.loading = false;
        state.wired = true;
        renderStats();
        renderList();
        return;
      }
      state.loading = false;
      state.wired = false;
      showRetry(
        copy('help_labels.offline_title', '信号没有接通'),
        copy('help_labels.offline_text', '网络开小差了。刷新一次，或者稍后再来。')
      );
    }
  };

  /* ---------- 账号状态 ---------- */

  const paintAccount = () => {
    const link = $('[data-account]');
    if (!link) return;
    const label = $('[data-account-label]', link);
    if (!state.session) {
      link.classList.remove('is-in');
      link.href = '/main/account/';
      if (label) label.textContent = copy('help_labels.account_login', '登录');
      link.removeAttribute('title');
      return;
    }
    const name = clean(state.profile && state.profile.nickname) || copy('help_labels.account_logged', '已登录');
    link.classList.add('is-in');
    link.href = '/main/account/';
    if (label) label.textContent = name.length > 6 ? name.slice(0, 6) + '…' : name;
    link.title = name + copy('help_labels.account_suffix', ' · 账号');
  };

  const applyAuth = async (st) => {
    state.session = (st && st.session) || null;
    state.profile = (st && st.profile) || null;
    state.member = !!(window.BZAuth && window.BZAuth.isMember && window.BZAuth.isMember());
    paintAccount();
    paintTicketGate();
    if (state.activeId) openDetail(state.activeId, true);
  };

  const bootAuth = async () => {
    if (!window.BZAuth) return;
    try {
      const st = await window.BZAuth.ready;
      await applyAuth(st);
      window.BZAuth.onChange((next) => { applyAuth(next); });
    } catch (e) { /* 未登录 / SDK 加载失败都保持匿名态 */ }
  };

  /* ---------- 筛选 ---------- */

  const searchInputs = () => [$('#globalSearchInput')].filter(Boolean);

  const syncHeaderClear = () => {
    const input = $('#globalSearchInput');
    const btn = $('[data-global-search-clear]');
    const shell = $('[data-search-shell]');
    const has = !!(input && input.value.trim());
    if (btn) btn.hidden = !has;
    if (shell) shell.classList.toggle('has-value', has);
  };

  const clearSearch = () => {
    state.q = '';
    searchInputs().forEach((input) => { input.value = ''; });
    syncHeaderClear();
    const url = new URL(location.href);
    if (url.searchParams.has('q')) {
      url.searchParams.delete('q');
      history.replaceState({}, '', url.pathname + (url.search || '') + url.hash);
    }
  };

  const refreshPageSearch = () => {
    if (page.isHall) {
      renderList();
      updateSearchUi();
    }
    if (page.isGuide) {
      paintFaq();
      paintGuideSearch();
    }
  };

  const resetFilters = () => {
    state.status = 'all';
    state.cat = 'all';
    clearSearch();
    $$('[data-status]').forEach((b) => {
      const on = b.dataset.status === 'all';
      b.classList.toggle('is-on', on);
      b.setAttribute('aria-selected', String(on));
    });
    $$('[data-cat]').forEach((b) => b.classList.toggle('is-on', b.dataset.cat === 'all'));
  };

  const bindFilters = () => {
    $$('[data-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('is-on')) return;
        state.status = btn.dataset.status;
        $$('[data-status]').forEach((b) => {
          const on = b === btn;
          b.classList.toggle('is-on', on);
          b.setAttribute('aria-selected', String(on));
        });
        renderList();
      });
    });

    $$('[data-cat]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('is-on')) return;
        state.cat = btn.dataset.cat;
        $$('[data-cat]').forEach((b) => b.classList.toggle('is-on', b === btn));
        renderList();
      });
    });

    document.addEventListener('click', (e) => {
      const reset = e.target.closest('[data-reset-filter]');
      if (!reset) return;
      if (reset.dataset.retry) { loadRequests(); return; }
      resetFilters();
      renderList();
      updateSearchUi();
    });
  };

  const bindHeaderSearch = () => {
    const target = page.isGuide ? '/help/guide/' : '/help/hall/';
    const placeholder = page.isGuide
      ? copy('help_labels.search_ph_guide', '搜索问答')
      : copy('help_labels.search_ph_hall', '搜索求助');
    const shell = $('[data-search-shell]');
    const form = $('#globalSearch');
    const input = $('#globalSearchInput');
    const toggle = $('[data-search-toggle]');
    const clearBtn = $('[data-global-search-clear]');
    const nav = $('#hnav');
    if (!shell || !form || !input) return;

    input.value = state.q;
    input.placeholder = placeholder;
    input.setAttribute('aria-label', placeholder);
    input.addEventListener('input', syncHeaderClear);

    let open = false;
    const setOpen = (next, focus) => {
      open = next;
      shell.classList.toggle('is-open', next);
      if (nav) nav.classList.toggle('is-searching', next);
      if (toggle) {
        toggle.setAttribute('aria-expanded', String(next));
        toggle.setAttribute('aria-label', next
          ? copy('help_labels.search_close', '关闭搜索')
          : copy('help_labels.search_open', '打开搜索'));
      }
      if (next && focus) {
        setTimeout(() => {
          input.focus();
          const len = input.value.length;
          if (len && input.setSelectionRange) input.setSelectionRange(len, len);
        }, 380);
      }
      if (!next) input.blur();
    };

    shell.addEventListener('click', (e) => {
      if (e.target.closest('[data-search-toggle]') || e.target.closest('[data-global-search-clear]')) return;
      if (!open) setOpen(true, true);
      else if (e.target === input) input.focus();
    });

    if (toggle) {
      toggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setOpen(!open, !open);
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        clearSearch();
        refreshPageSearch();
        input.focus();
      });
    }

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim();
      location.href = target + (q ? '?q=' + encodeURIComponent(q) : '');
    });

    syncHeaderClear();
    if (state.q) setOpen(true, false);

    document.addEventListener('pointerdown', (e) => {
      if (open && !shell.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && open) setOpen(false);
    });

    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-search-clear]')) {
        clearSearch();
        if (page.isHall) { renderList(); updateSearchUi(); }
        return;
      }
      if (e.target.closest('[data-guide-clear]')) {
        clearSearch();
        if (page.isGuide) { paintFaq(); paintGuideSearch(); }
      }
    });
  };

  const bindFaqMotion = () => {
    const list = $('[data-faq-list]');
    if (!list) return;
    $$('[data-faq-list] details').forEach((item) => {
      if (item.dataset.faqMotion) return;
      item.dataset.faqMotion = '1';
      const summary = item.querySelector('summary');
      const panel = item.querySelector('.faq-a');
      if (!summary || !panel) return;
      let busy = false;

      summary.addEventListener('click', (e) => {
        e.preventDefault();
        if (busy) return;
        if (reduce) {
          item.open = !item.open;
          return;
        }

        const opening = !item.open;
        busy = true;
        const pad = getComputedStyle(panel).paddingBottom;

        if (opening) {
          item.open = true;
          const end = panel.offsetHeight;
          panel.style.transition = 'none';
          panel.style.overflow = 'hidden';
          panel.style.height = '0px';
          panel.style.paddingBottom = '0px';
          panel.style.opacity = '0';
          panel.offsetHeight;
          panel.style.transition = 'height 0.34s var(--ease), padding-bottom 0.34s var(--ease), opacity 0.26s ease';
          panel.style.height = end + 'px';
          panel.style.paddingBottom = pad;
          panel.style.opacity = '1';
        } else {
          const start = panel.offsetHeight;
          panel.style.transition = 'none';
          panel.style.overflow = 'hidden';
          panel.style.height = start + 'px';
          panel.style.paddingBottom = pad;
          panel.style.opacity = '1';
          panel.offsetHeight;
          panel.style.transition = 'height 0.3s var(--ease), padding-bottom 0.3s var(--ease), opacity 0.22s ease';
          panel.style.height = '0px';
          panel.style.paddingBottom = '0px';
          panel.style.opacity = '0';
        }

        let finished = false;
        const finish = () => {
          if (finished) return;
          finished = true;
          panel.removeEventListener('transitionend', onEnd);
          if (!opening) item.open = false;
          panel.style.cssText = '';
          busy = false;
        };
        const onEnd = (ev) => { if (ev.propertyName === 'height') finish(); };
        panel.addEventListener('transitionend', onEnd);
        window.setTimeout(finish, 420);
      });
    });
  };

  const bindGuidePage = () => {
    if (!page.isGuide) return;
    paintFaq();
    paintGuideSearch();
    if (state.q) {
      setTimeout(() => {
        const faq = $('#faq');
        if (faq) faq.scrollIntoView({ block: 'start' });
      }, 120);
    }
  };

  const paintPageNav = () => {
    const path = location.pathname.replace(/\/+$/, '/');
    $$('[data-nav]').forEach((link) => {
      const target = '/help/' + link.dataset.nav + '/';
      const on = path === target || path.indexOf(target) === 0;
      link.classList.toggle('is-current', on);
      if (on) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  };

  /* ---------- 卡片点击 ---------- */

  const bindList = () => {
    const list = $('#hrList');
    if (!list) return;

    list.addEventListener('click', (e) => {
      const card = e.target.closest('.hr-card');
      if (!card) return;
      openDetail(card.dataset.id);
    });

    list.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const card = e.target.closest('.hr-card');
      if (!card) return;
      e.preventDefault();
      openDetail(card.dataset.id);
    });

    // 看板里的卡片跟列表共用一套点击逻辑
    const board = $('#hrBoard');
    if (board) {
      board.addEventListener('click', (e) => {
        const card = e.target.closest('.hr-card');
        if (!card) return;
        openDetail(card.dataset.id);
      });
      board.addEventListener('keydown', (e) => {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        const card = e.target.closest('.hr-card');
        if (!card) return;
        e.preventDefault();
        openDetail(card.dataset.id);
      });
    }

    // 列表 / 看板切换
    $$('[data-hview]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.hview === 'board';
        if (next === state.board) return;
        state.board = next;
        try {
          const u = new URL(location.href);
          if (state.board) u.searchParams.set('view', 'board');
          else u.searchParams.delete('view');
          history.replaceState(null, '', u.pathname + u.search + u.hash);
        } catch (err) { /* 忽略 */ }
        renderList();
      });
    });

    if (!fine || reduce) return;
    let raf = 0;
    let current = null;
    list.addEventListener('pointermove', (e) => {
      const card = e.target.closest('.hr-card');
      if (!card) return;
      current = card;
      if (raf) return;
      raf = requestAnimationFrame(() => {
        if (current) {
          const r = current.getBoundingClientRect();
          current.style.setProperty('--mx', (e.clientX - r.left).toFixed(0) + 'px');
          current.style.setProperty('--my', (e.clientY - r.top).toFixed(0) + 'px');
        }
        raf = 0;
      });
    });
  };

  /* ---------- 弹层 ---------- */

  let lastFocus = null;

  const openModal = (modal) => {
    if (!modal) return;
    closeModals(modal);
    const tip = $('#hToast');
    if (tip) tip.hidden = true;
    lastFocus = document.activeElement;
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
  };

  const closeModals = (except) => {
    $$('.hmodal').forEach((m) => {
      if (m !== except) m.hidden = true;
    });
    if (!except) {
      document.body.style.overflow = '';
      if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
      lastFocus = null;
    }
  };

  const toast = (text) => {
    const el = $('#hToast');
    if (!el) return;
    el.textContent = text;
    el.hidden = false;
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { el.hidden = true; }, 2800);
  };

  /* ---------- 私密工单 ---------- */

  const ticketEls = () => ({
    form: $('#ticketForm'),
    locked: $('[data-ticket-locked]'),
    fields: $('[data-ticket-fields]'),
    text: $('[data-ticket-locked-text]'),
    login: $('[data-ticket-login]'),
    mine: $('[data-ticket-mine]'),
    list: $('[data-ticket-list]'),
    msg: $('#ticketMsg'),
    submit: $('#ticketSubmit'),
  });

  let ticketFetchToken = 0;

  const ticketRowHtml = (t) => {
    const label = TICKET_STATUS[t.status] || copy('help_labels.ticket_open', '待处理');
    const cls = t.status === 'done' ? 'is-done' : t.status === 'doing' ? 'is-doing' : 'is-open';
    return '<div class="ticket-row">' +
      '<div class="ticket-row-top"><b>' + esc(clean(t.title)) + '</b>' +
        '<time>' + esc(relTime(t.created_at)) + '</time></div>' +
      '<span class="ticket-status ' + cls + '">' + esc(label) + '</span>' +
      (t.reply
        ? '<div class="ticket-reply"><b>' + esc(copy('help_ticket.reply_label', '运营回复')) + '</b>' + esc(String(t.reply)) + '</div>'
        : '') +
    '</div>';
  };

  const fetchMyTickets = async () => {
    const el = ticketEls();
    if (!el.mine || !el.list) return;
    if (!state.session || !state.member) {
      el.mine.hidden = true;
      return;
    }
    const st = window.BZAuth && window.BZAuth.state;
    if (!st || !st.client) return;

    const token = ++ticketFetchToken;
    try {
      const { data, error } = await st.client
        .from('tickets')
        .select('id,title,status,reply,created_at')
        .eq('user_id', state.session.user.id)
        .order('created_at', { ascending: false })
        .limit(4);
      if (token !== ticketFetchToken) return;
      if (error || !Array.isArray(data) || !data.length) {
        el.mine.hidden = true;
        return;
      }
      el.mine.hidden = false;
      el.list.innerHTML = data.map(ticketRowHtml).join('');
    } catch (err) {
      if (token === ticketFetchToken) el.mine.hidden = true;
    }
  };

  const paintTicketGate = () => {
    const el = ticketEls();
    if (!el.locked || !el.fields) return;

    if (!state.session) {
      el.locked.hidden = false;
      el.fields.hidden = true;
      if (el.text) el.text.textContent = copy('help_ticket.gate_login', '登录并激活账号后，才能提交私密工单。');
      if (el.login) {
        el.login.hidden = false;
        el.login.href = '/main/account/?next=' + encodeURIComponent('/help/ticket/');
        el.login.textContent = copy('help_ticket.login', '去登录');
      }
      if (el.mine) el.mine.hidden = true;
      return;
    }

    if (!state.member) {
      el.locked.hidden = false;
      el.fields.hidden = true;
      if (el.text) el.text.textContent = copy('help_ticket.gate_activate', '这个账号还没激活。先兑换邀请码，再来提交私密工单。');
      if (el.login) {
        el.login.hidden = false;
        el.login.href = '/main/account/';
        el.login.textContent = copy('help_ticket.login_activate', '去激活账号');
      }
      if (el.mine) el.mine.hidden = true;
      return;
    }

    el.locked.hidden = true;
    el.fields.hidden = false;
    const contact = el.form && el.form.elements.contact;
    if (contact && !contact.value) {
      contact.value = clean(state.profile && state.profile.mc_id) || '';
    }
    fetchMyTickets();
  };

  const sayTicket = (text, ok) => {
    const m = $('#ticketMsg');
    if (!m) return;
    m.textContent = text;
    m.classList.toggle('ok', !!ok);
    m.hidden = false;
  };

  const submitTicket = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const st = window.BZAuth ? await window.BZAuth.ready : null;
    if (!st || !st.session) {
      location.href = '/main/account/?next=' + encodeURIComponent('/help/ticket/');
      return;
    }
    if (!window.BZAuth.isMember()) {
      sayTicket(copy('help_labels.ticket_not_member', '账号还没激活，不能提交工单。'), false);
      return;
    }

    const title = String(form.elements.title.value || '').trim();
    const body = String(form.elements.body.value || '').trim();
    const contact = String(form.elements.contact.value || '').trim();
    if (!title) { sayTicket(copy('help_labels.ticket_no_title', '标题不能空着。'), false); form.elements.title.focus(); return; }
    if (body.length < 8) { sayTicket(copy('help_labels.ticket_short_body', '详细说明再写几句。'), false); form.elements.body.focus(); return; }

    const btn = $('#ticketSubmit');
    if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }

    const note = TOPICS[pickState.topic] || '其他';
    const fullBody = '【类型】' + note + (contact ? '\n【联系方式】' + contact : '') + '\n\n' + body;

    let res = null;
    try {
      res = await st.client.from('tickets').insert({
        user_id: st.session.user.id,
        title,
        body: fullBody,
        kind: 'help',
        status: 'open',
      }).select('id,title,status,reply,created_at').single();
    } catch (err) {
      res = { error: err };
    }

    if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }

    if (!res || res.error) {
      sayTicket(friendlyError(res && res.error && res.error.message), false);
      return;
    }

    sayTicket(copy('help_labels.ticket_ok', '工单已提交，运营组会在这里回复。'), true);
    form.reset();
    pickState.topic = 'account';
    $$('[data-pick="topic"] button').forEach((b) => {
      b.classList.toggle('is-on', b.dataset.value === 'account');
    });
    if (form.elements.contact) {
      form.elements.contact.value = clean(state.profile && state.profile.mc_id) || '';
    }
    fetchMyTickets();
    toast(copy('help_labels.toast_ticket', '私密工单已提交。'));
  };

  /* ---------- 发布 ---------- */

  const formEl = $('#helpForm');
  const pickState = { category: 'build', urgency: 'normal', topic: 'account' };

  const resetPick = () => {
    pickState.category = 'build';
    pickState.urgency = 'normal';
    pickState.topic = 'account';
    $$('[data-pick]').forEach((group) => {
      const key = group.dataset.pick;
      $$('button', group).forEach((b) => {
        b.classList.toggle('is-on', b.dataset.value === pickState[key]);
      });
    });
  };

  const openPublish = async () => {
    if (!formEl) {
      location.href = '/help/hall/?publish=1';
      return;
    }
    if (!configured || state.wired === false) {
      toast(state.loading
        ? copy('help_labels.toast_wait', '稍等，信号正在接通。')
        : copy('help_labels.toast_wiring', '求助站正在接线，暂时还不能发出求助。'));
      return;
    }
    const st = window.BZAuth ? await window.BZAuth.ready : null;
    if (!st || !st.session) {
      location.href = '/main/account/?next=' + encodeURIComponent('/help/hall/?publish=1');
      return;
    }
    if (!window.BZAuth.isMember()) {
      toast(copy('help_labels.toast_not_member', '账号还没激活，先在「账号」页兑换邀请码。'));
      return;
    }

    if (formEl) formEl.reset();
    resetPick();
    const msg = $('#formMsg');
    if (msg) { msg.hidden = true; msg.classList.remove('ok'); }
    const contact = formEl && formEl.elements.contact;
    if (contact && !contact.value) {
      contact.value = clean(st.profile && st.profile.mc_id) || '';
    }

    openModal($('#publishModal'));
    const url = new URL(location.href);
    if (url.searchParams.get('publish') === '1') {
      url.searchParams.delete('publish');
      history.replaceState({}, '', url.pathname + (url.search || '') + url.hash);
    }
    requestAnimationFrame(() => {
      const title = formEl && formEl.elements.title;
      if (title) title.focus();
    });
  };

  const sayForm = (text, ok) => {
    const m = $('#formMsg');
    if (!m) return;
    m.textContent = text;
    m.classList.toggle('ok', !!ok);
    m.hidden = false;
  };

  /* 字段级错误：哪一格错了就在哪一格下面写，别只往表单底部塞一行 */
  const fieldError = (form, name, text) => {
    const input = form && form.elements ? form.elements[name] : null;
    if (!input) return;
    const wrap = input.closest('.hf') || input.parentElement;
    if (!wrap) return;
    wrap.classList.toggle('is-invalid', !!text);
    if (text) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
    let err = wrap.querySelector('.hf-err');
    if (!text) {
      if (err) { err.textContent = ''; err.hidden = true; }
      return;
    }
    if (!err) {
      err = document.createElement('p');
      err.className = 'hf-err';
      wrap.appendChild(err);
    }
    err.textContent = text;
    err.hidden = false;
  };

  const submitForm = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const st = window.BZAuth ? await window.BZAuth.ready : null;
    if (!st || !st.session) {
      location.href = '/main/account/?next=' + encodeURIComponent('/help/hall/');
      return;
    }
    if (!window.BZAuth.isMember()) {
      sayForm(copy('help_labels.form_not_member', '账号还没激活，不能发出求助。'), false);
      return;
    }

    const title = String(form.elements.title.value || '').trim();
    const body = String(form.elements.body.value || '').trim();
    if (!title) { fieldError(form, 'title', copy('help_labels.form_no_title', '标题不能空着。')); form.elements.title.focus(); return; }
    if (body.length < 6) { fieldError(form, 'body', copy('help_labels.form_short_body', '详细说明再写几句，别让人只能猜。')); form.elements.body.focus(); return; }

    const btn = $('#pubSubmit');
    if (btn) { btn.disabled = true; btn.classList.add('is-busy'); }

    const payload = {
      user_id: st.session.user.id,
      title,
      body,
      category: pickState.category,
      urgency: pickState.urgency,
      reward: String(form.elements.reward.value || '').trim() || null,
      location: String(form.elements.location.value || '').trim() || null,
      contact: String(form.elements.contact.value || '').trim() || null,
    };

    let data = null;
    let error = null;
    try {
      const res = await st.client.from('help_requests').insert(payload).select(COLS).single();
      data = res.data;
      error = res.error;
    } catch (err) {
      error = err;
    }

    if (btn) { btn.disabled = false; btn.classList.remove('is-busy'); }

    if (error) {
      sayForm(friendlyError(error.message), false);
      return;
    }

    sayForm(copy('help_labels.form_ok', '信号已发出，等岛民认领。'), true);
    if (data) {
      state.items.unshift(data);
      state.seenStats = true;
      resetFilters();
      renderStats();
      renderList();
    } else {
      loadRequests();
    }
    toast(copy('help_labels.toast_publish', '求助已发出，灯会一直亮着。'));
    setTimeout(() => {
      closeModals();
      if (formEl) formEl.reset();
    }, 1200);
  };

  /* ---------- 详情 ---------- */

  const contactBox = (html, locked) => {
    const box = $('[data-d-contact]');
    if (!box) return;
    box.hidden = false;
    box.classList.toggle('is-locked', !!locked);
    box.innerHTML = '<b>' + esc(copy('help_labels.contact_title', '联系方式')) + '</b>' + html;
  };

  const fetchContact = async (id) => {
    if (id in state.contacts) return state.contacts[id];
    const st = window.BZAuth && window.BZAuth.state;
    if (!st || !st.client) return undefined;
    try {
      const { data, error } = await st.client.rpc('help_contact', { p_id: id });
      if (error) throw error;
      state.contacts[id] = data || '';
      return state.contacts[id];
    } catch (err) {
      console.warn('[求助站] 读取联系方式失败', err);
      return undefined;
    }
  };

  const paintContact = async (it) => {
    const isOwner = state.session && it.user_id === state.session.user.id;
    const isHelper = state.session && it.helper_id === state.session.user.id;

    if (!state.session) {
      contactBox('<span>' + esc(copy('help_labels.contact_login', '登录并激活账号、认领这单之后，才会看到对方留下的联系方式。')) + '</span>', true);
      return;
    }
    if (!isOwner && !isHelper) {
      contactBox('<span>' + esc(copy('help_labels.contact_claim', '认领之后才能看到对方的联系方式。')) + '</span>', true);
      return;
    }

    contactBox('<span>' + esc(copy('help_labels.contact_loading', '正在读取联系方式…')) + '</span>', false);
    const contact = await fetchContact(it.id);
    if (state.activeId !== it.id) return;
    if (contact === undefined) {
      contactBox('<span>' + esc(copy('help_labels.contact_fail', '联系方式暂时读不出来，稍后再试。')) + '</span>', true);
    } else if (!contact) {
      contactBox('<span>' + esc(copy('help_labels.contact_none', '对方没有留下联系方式，可以在游戏里直接碰头。')) + '</span>', true);
    } else {
      contactBox('<span></span>', false);
      const span = $('[data-d-contact] span');
      if (span) span.textContent = contact;
    }
  };

  /* ---------- 处理时间线 ---------- */
  const paintTimeline = async (it) => {
    const box = $('[data-d-log]');
    if (!box) return;
    box.hidden = true;
    box.innerHTML = '';
    try {
      const res = await fetch(
        API + '/rest/v1/help_events?select=id,kind,note,actor_name,created_at&request_id=eq.'
          + encodeURIComponent(it.id) + '&order=created_at.asc&limit=40',
        { headers: HEADERS, cache: 'no-store' }
      );
      if (!res.ok) return;
      const rows = await res.json();
      if (!Array.isArray(rows) || !rows.length) return;
      // 请求回来时可能已经翻到另一单了，别把旧记录贴到新标题下
      if (state.activeId !== it.id) return;
      box.innerHTML = '<div class="dlog-title">处理记录</div>' + rows.map((r) =>
        '<div class="dlog-row">' +
          '<i class="dlog-dot is-' + esc(r.kind) + '" aria-hidden="true"></i>' +
          '<span class="dlog-note">' + esc(clean(r.note) || '更新') + '</span>' +
          '<span class="dlog-meta">' + esc(clean(r.actor_name) || '系统') + ' · ' + esc(relTime(r.created_at)) + '</span>' +
        '</div>').join('');
      box.hidden = false;
    } catch (e) { /* 没这张表就当没有记录 */ }
  };

  /* ---------- 结单评价：只有发起人、只有已解决 ---------- */
  const paintRate = (it) => {
    const box = $('[data-d-rate]');
    if (!box) return;
    box.hidden = true;
    box.innerHTML = '';
    if (!state.session || it.user_id !== state.session.user.id) return;
    if (it.status !== 'solved') return;
    box.hidden = false;
    if (it.rating) {
      const n = Math.max(1, Math.min(5, Number(it.rating)));
      box.innerHTML = '<div class="drate-done"><b>' + '★'.repeat(n) + '☆'.repeat(5 - n) + '</b>' +
        (clean(it.rating_note) ? '<span>' + esc(clean(it.rating_note)) + '</span>' : '') + '</div>';
      return;
    }
    box.innerHTML = '<div class="drate-title">这单处理得怎么样？</div>' +
      '<div class="drate-stars">' +
        [1, 2, 3, 4, 5].map((n) => '<button type="button" data-rate="' + n + '" aria-label="' + n + ' 分">★</button>').join('') +
      '</div>';
  };

  const submitRate = async (score) => {
    const it = state.items.find((r) => r.id === state.activeId);
    if (!it) return;
    const st = window.BZAuth ? await window.BZAuth.ready : null;
    if (!st || !st.session) return;
    const { error } = await st.client.rpc('help_rate', { p_id: it.id, p_rating: score, p_note: null });
    if (error) { toast(friendlyError(error.message)); return; }
    it.rating = score;
    paintRate(it);
    toast('谢谢评价');
  };

  const detailActions = (it) => {
    const box = $('[data-d-actions]');
    if (!box) return;
    box.innerHTML = '';

    if (!state.session) {
      box.innerHTML =
        '<a class="hbtn is-gold" href="/main/account/?next=' + encodeURIComponent('/help/hall/') + '">' +
          esc(copy('help_labels.act_login_claim', '登录后认领')) + '</a>' +
        '<button class="hbtn is-quiet" type="button" data-close>' +
          esc(copy('help_labels.act_close', '关闭')) + '</button>';
      return;
    }
    if (!state.member) {
      box.innerHTML =
        '<a class="hbtn is-ghost" href="/main/account/">' +
          esc(copy('help_labels.act_activate', '先激活账号')) + '</a>' +
        '<button class="hbtn is-quiet" type="button" data-close>' +
          esc(copy('help_labels.act_close', '关闭')) + '</button>';
      return;
    }

    const isOwner = it.user_id === state.session.user.id;
    const isHelper = it.helper_id === state.session.user.id;
    const parts = [];

    if (it.status === 'open' && !isOwner) {
      parts.push('<button class="hbtn is-gold" type="button" data-act="claim">' + esc(copy('help_labels.act_claim', '认领这单')) + '</button>');
    }
    if (it.status === 'open' && isOwner) {
      parts.push('<button class="hbtn is-gold" type="button" data-act="resolve">' + esc(copy('help_labels.act_resolve', '标记已解决')) + '</button>');
    }
    if (it.status === 'claimed' && (isOwner || isHelper)) {
      parts.push('<button class="hbtn is-gold" type="button" data-act="resolve">' + esc(copy('help_labels.act_resolve', '标记已解决')) + '</button>');
    }
    if ((it.status === 'open' || it.status === 'claimed') && isOwner) {
      parts.push('<button class="hbtn is-quiet" type="button" data-act="cancel">' + esc(copy('help_labels.act_cancel', '撤回求助')) + '</button>');
    }
    if (it.status === 'solved') {
      parts.push('<span class="detail-done">' + esc(copy('help_labels.act_done', '这单已经解决')) + '</span>');
    }
    parts.push('<button class="hbtn is-quiet" type="button" data-close>' + esc(copy('help_labels.act_close', '关闭')) + '</button>');
    box.innerHTML = parts.join('');
  };

  const openDetail = (id, quiet) => {
    const it = state.items.find((r) => r.id === id);
    if (!it) return;
    state.activeId = id;
    const modal = $('#detailModal');
    if (!modal) return;

    const title = $('[data-d-title]', modal);
    if (title) title.textContent = clean(it.title) || copy('help_hall.detail_title', '求助详情');
    const kicker = $('[data-d-kicker]', modal);
    if (kicker) kicker.textContent = (CATS[it.category] || '其他').toUpperCase() + ' / ' + copy('help_labels.detail_kicker', 'SIGNAL DETAIL');

    const tags = $('[data-d-tags]', modal);
    if (tags) {
      tags.innerHTML = statusPill(it.status) +
        '<span class="hr-cat">' + esc(CATS[it.category] || '其他') + '</span>' +
        (it.urgency === 'high' ? '<span class="hr-urgent">' + esc(copy('help_labels.urg_high', '急')) + '</span>' : '') +
        (it.reward ? '<span class="hr-reward">' + esc(clean(it.reward)) + '</span>' : '');
    }

    const body = $('[data-d-body]', modal);
    if (body) body.textContent = String(it.body || '').trim() || copy('help_labels.detail_empty', '对方没有写详细说明。');

    const meta = $('[data-d-meta]', modal);
    if (meta) {
      const fallbackName = copy('help_labels.fallback_name', '岛民');
      const rows = [
        [copy('help_labels.detail_ticket', '工单号'), clean(it.ticket_no) || copy('help_labels.no_fill', '没有填写')],
        [copy('help_labels.detail_author', '发起人'), (clean(it.author_name) || fallbackName) + ' · ' + relTime(it.created_at)],
        [copy('help_labels.detail_status', '状态'), STATUS[it.status] || it.status],
        [copy('help_labels.detail_priority', '优先级'), PRIORITY[Number(it.priority) || 2] || '普通'],
        [copy('help_labels.detail_location', '位置'), clean(it.location) || copy('help_labels.no_fill', '没有填写')],
        [copy('help_labels.detail_reward', '悬赏'), clean(it.reward) || copy('help_labels.no_reward', '没有悬赏')],
        [copy('help_labels.detail_helper', '认领人'), it.status === 'open' ? copy('help_labels.no_helper', '还没有人认领') : (clean(it.helper_name) || fallbackName)],
        [copy('help_labels.detail_created', '发出时间'), fullTime(it.created_at)],
      ];
      meta.innerHTML = rows.map((r) =>
        '<div><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>').join('');
    }

    paintContact(it);
    paintRate(it);
    paintTimeline(it);
    detailActions(it);

    const msg = $('[data-d-msg]', modal);
    if (msg) msg.hidden = true;

    if (!quiet) {
      openModal(modal);
      requestAnimationFrame(() => {
        const x = $('.hmodal-x', modal);
        if (x) x.focus();
      });
    }
  };

  const act = async (kind, id) => {
    const it = state.items.find((r) => r.id === id);
    if (!it) return;
    const st = window.BZAuth ? await window.BZAuth.ready : null;
    if (!st || !st.session) {
      location.href = '/main/account/?next=' + encodeURIComponent('/help/hall/');
      return;
    }
    if (!window.BZAuth.isMember()) {
      toast(copy('help_labels.toast_not_member', '账号还没激活，先在「账号」页兑换邀请码。'));
      return;
    }

    const btn = $('[data-act="' + kind + '"]');
    if (kind === 'cancel' && btn && btn.dataset.confirm !== '1') {
      btn.dataset.confirm = '1';
      btn.textContent = copy('help_labels.act_cancel_confirm', '再点一次，确认撤回');
      return;
    }
    if (btn) { btn.disabled = true; btn.textContent = copy('help_labels.act_processing', '处理中…'); }

    let error = null;
    let data = null;
    try {
      if (kind === 'claim') {
        const res = await st.client.rpc('help_claim', { p_id: id });
        error = res.error;
        data = res.data;
      } else if (kind === 'resolve') {
        const res = await st.client.rpc('help_resolve', { p_id: id });
        error = res.error;
      } else if (kind === 'cancel') {
        const res = await st.client.rpc('help_cancel', { p_id: id });
        error = res.error;
      }
    } catch (err) {
      error = err;
    }

    if (error) {
      const msg = $('[data-d-msg]');
      if (msg) { msg.textContent = friendlyError(error.message); msg.hidden = false; }
      if (btn) {
        btn.disabled = false;
        btn.textContent = kind === 'claim'
          ? copy('help_labels.act_claim', '认领这单')
          : kind === 'resolve'
            ? copy('help_labels.act_resolve', '标记已解决')
            : copy('help_labels.act_cancel', '撤回求助');
        delete btn.dataset.confirm;
      }
      return;
    }

    if (kind === 'claim') {
      const name = clean(st.profile && st.profile.nickname) || copy('help_labels.fallback_name', '岛民');
      it.status = 'claimed';
      it.helper_id = st.session.user.id;
      it.helper_name = name;
      it.claimed_at = new Date().toISOString();
      if (data && data.contact) state.contacts[id] = data.contact;
      toast(copy('help_labels.toast_claim', '已认领，联系方式在详情里。'));
    } else if (kind === 'resolve') {
      it.status = 'solved';
      it.solved_at = new Date().toISOString();
      toast(copy('help_labels.toast_resolve', '已标记解决，谢谢提灯。'));
    } else if (kind === 'cancel') {
      it.status = 'closed';
      const idx = state.items.indexOf(it);
      if (idx >= 0) state.items.splice(idx, 1);
      state.activeId = null;
      closeModals();
      toast(copy('help_labels.toast_cancel', '这条求助已撤回。'));
    }

    state.seenStats = true;
    renderStats();
    renderList();
    if (kind !== 'cancel') openDetail(id, true);
  };

  const bindModals = () => {
    document.addEventListener('click', (e) => {
      if (e.target.closest('[data-open-publish]')) {
        e.preventDefault();
        openPublish();
        return;
      }
      if (e.target.closest('[data-close]')) {
        e.preventDefault();
        closeModals();
        return;
      }
      const actionBtn = e.target.closest('[data-act]');
      if (actionBtn && state.activeId) {
        e.preventDefault();
        act(actionBtn.dataset.act, state.activeId);
        return;
      }
      const rateBtn = e.target.closest('[data-rate]');
      if (rateBtn && state.activeId) {
        e.preventDefault();
        submitRate(Number(rateBtn.dataset.rate));
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && $$('.hmodal').some((m) => !m.hidden)) {
        closeModals();
      }
    });

    $$('[data-pick]').forEach((group) => {
      group.addEventListener('click', (e) => {
        const btn = e.target.closest('button[data-value]');
        if (!btn) return;
        pickState[group.dataset.pick] = btn.dataset.value;
        $$('button', group).forEach((b) => b.classList.toggle('is-on', b === btn));
      });
    });

    if (formEl) {
      formEl.addEventListener('submit', submitForm);
      formEl.addEventListener('input', (e) => {
        const named = e.target.closest('[name]');
        if (named) fieldError(formEl, named.name, '');
      });
    }
  };

  /* ---------- 动效 ---------- */

  const bindNav = () => {
    const nav = $('#hnav');
    if (!nav) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        nav.classList.toggle('is-stuck', window.scrollY > 16);
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  };

  const bindReveal = () => {
    const els = $$('[data-reveal]');
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((el) => io.observe(el));
  };

  const bindBeacon = () => {
    const hero = $('.hero');
    const beacon = $('[data-beacon]');
    const dial = beacon && beacon.querySelector('.beacon-dial');
    if (!hero) return;

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([entry]) => {
        hero.classList.toggle('is-idle', !entry.isIntersecting);
      }, { rootMargin: '120px' });
      io.observe(hero);
    }

    if (!dial || reduce || !fine) return;

    let raf = 0;
    let px = 0;
    let py = 0;
    hero.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const r = hero.getBoundingClientRect();
        px = ((e.clientX - r.left) / r.width - 0.5) * 12;
        py = ((e.clientY - r.top) / r.height - 0.5) * 10;
        dial.style.setProperty('--bx', px.toFixed(1) + 'px');
        dial.style.setProperty('--by', py.toFixed(1) + 'px');
        raf = 0;
      });
    });
    hero.addEventListener('pointerleave', () => {
      dial.style.setProperty('--bx', '0px');
      dial.style.setProperty('--by', '0px');
    });
  };

  /* ---------- 启动 ---------- */

  /* 空闲时预热主站和音乐站，跨副站切换少等一次往返 */
  const prefetchSites = () => {
    const conn = navigator.connection || {};
    if (conn.saveData || /^2g/.test(conn.effectiveType || '')) return;
    ['/main/', '/music/'].forEach((href) => {
      if (document.querySelector('link[rel="prefetch"][href="' + href + '"]')) return;
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.as = 'document';
      link.href = href;
      document.head.appendChild(link);
    });
  };

  const init = async () => {
    bindFaqMotion();
    if (window.BZHelpCopy && window.BZHelpCopy.ready) {
      try { await window.BZHelpCopy.ready; } catch (e) { /* 用默认文案 */ }
    }
    applyCopyLabels();

    document.documentElement.dataset.reveal = 'on';
    const year = $('#year');
    if (year) year.textContent = String(new Date().getFullYear());

    document.addEventListener('visibilitychange', () => {
      document.body.classList.toggle('is-hidden', document.hidden);
    });

    paintPageNav();
    bindNav();
    bindReveal();
    bindBeacon();
    bindFilters();
    bindHeaderSearch();
    bindGuidePage();
    bindList();
    bindModals();

    const ticketForm = $('#ticketForm');
    if (ticketForm) ticketForm.addEventListener('submit', submitTicket);

    bootAuth();

    if (window.requestIdleCallback) window.requestIdleCallback(prefetchSites, { timeout: 3000 });
    else window.setTimeout(prefetchSites, 2400);

    if (page.isHall) {
      loadRequests();
      if (new URLSearchParams(location.search).get('publish') === '1') {
        setTimeout(() => { openPublish(); }, 0);
      }
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
