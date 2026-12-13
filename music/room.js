/* ============================================================
   白鹭洲 · 音乐站「一起听」
   一个人放，其他人跟着听。
   ------------------------------------------------------------
   房间认人只看音乐平台账号（网易云 / QQ 音乐 / 酷狗），
   不看站点账号：没兑换邀请码的群友也能开房、也能进别人的房。

   平台凭证在 HttpOnly cookie 里，浏览器读不到，
   所以读写在 /api/music/rooms 这一层收口：
     GET    /api/music/rooms        房间列表
     POST   /api/music/rooms        开房
     GET    /api/music/rooms/:id    轮询（?beat=1 顺带报到）
     POST   /api/music/rooms/:id    join / beat / state / leave / end

   不依赖 Realtime：房间状态是一行，成员每 3 秒读一次，
   用 position_ms + updated_at 算出「现在该放到第几秒」，
   晚进来的人也能对上。
   ============================================================ */
import { trackKey } from './track-utils.js';

(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const roomBtn = $('#roomBtn');
  const modal = $('#mrModal');
  if (!roomBtn || !modal || !window.BZMusic) return;

  const API = '/api/music/rooms';
  const POLL_MS = 3000;
  const BEAT_EVERY = 6;      // 每 6 次轮询（约 18 秒）报一次到
  const STALE_MS = 90000;    // 主持人 90 秒没动静就当房间散了

  const els = {
    name: $('#mrName'),
    create: $('#mrCreate'),
    list: $('#mrList'),
    msg: $('#mrMsg'),
    bar: $('#mrBar'),
    barName: $('#mrBarName'),
    barMeta: $('#mrBarMeta'),
    barTrack: $('#mrBarTrack'),
    stack: $('#mrStack'),
    barPlay: $('#mrBarPlay'),
    barLeave: $('#mrBarLeave'),
  };

  const state = {
    id: null,
    host: false,
    row: null,
    me: null,
    poll: 0,
    push: 0,
    pushTick: 0,
    tick: 0,
    lastPush: 0,
    applying: false,
    busy: false,
  };

  const say = (text, ok) => {
    const m = els.msg;
    if (!m) return;
    m.textContent = text || '';
    m.hidden = !text;
    m.classList.toggle('is-ok', !!ok);
  };

  const request = async (path, init) => {
    const opts = { credentials: 'same-origin', cache: 'no-store', ...(init || {}) };
    if (opts.body) opts.headers = { 'content-type': 'application/json', ...(opts.headers || {}) };
    let res;
    try {
      res = await fetch(API + path, opts);
    } catch (e) {
      return { error: 'offline' };
    }
    let data = null;
    try { data = await res.json(); } catch (e) { data = null; }
    if (res.status === 401) return { error: 'login_required', ...(data || {}) };
    if (!res.ok) return { error: 'http_' + res.status, ...(data || {}) };
    return data || {};
  };

  /* 我是谁：读 /api/music/auth/me 里那份平台身份 */
  const whoami = async () => {
    try {
      const res = await fetch('/api/music/auth/me', { credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) return null;
      const data = await res.json();
      state.me = (data && data.room) || null;
      return state.me;
    } catch (e) {
      return null;
    }
  };

  const isStale = (row) => {
    const t = new Date((row && (row.updated_at || 0)) || 0).getTime();
    return !t || Date.now() - t > STALE_MS;
  };

  const tk = (t) => (t ? trackKey(t) : '');

  /* ---------- 主持人：把状态写回去 ---------- */

  const pushState = async (force) => {
    if (!state.host || !state.id) return;
    const now = Date.now();
    if (!force && now - state.lastPush < 700) {
      clearTimeout(state.push);
      state.push = setTimeout(() => pushState(true), 700);
      return;
    }
    state.lastPush = now;
    const s = window.BZMusic.getState();
    const data = await request('/' + encodeURIComponent(state.id), {
      method: 'POST',
      body: JSON.stringify({
        action: 'state',
        track: s.track || null,
        playing: !!s.playing,
        position_ms: Math.max(0, Math.round((s.position || 0) * 1000)),
      }),
    });
    if (data && data.ended) {
      toast('房间已经结束');
      leave(true);
    }
  };

  /* ---------- 成员：把房间状态套到本地播放器上 ---------- */

  const applyRoom = (row) => {
    if (!row || state.host || state.applying) return;
    const track = row.track;
    if (!track || !track.title) return;
    const s = window.BZMusic.getState();
    const same = s.track && tk(s.track) === tk(track);
    const updated = new Date(row.updated_at || Date.now()).getTime();
    const elapsed = row.playing ? Math.max(0, (Date.now() - updated) / 1000) : 0;
    const target = Math.max(0, (Number(row.position_ms) || 0) / 1000 + elapsed);

    state.applying = true;
    try {
      if (!same) {
        window.BZMusic.playTrack(track, { at: target, autoplay: true });
      } else {
        if (row.playing && !s.playing) window.BZMusic.play();
        if (!row.playing && s.playing) window.BZMusic.pause();
        if (Math.abs((s.position || 0) - target) > 3) window.BZMusic.seek(target);
      }
    } finally {
      // 播放器事件是本地的，给一点点时间再放开，避免把自己算成「变化」写回去
      setTimeout(() => { state.applying = false; }, 60);
    }
  };

  /* ---------- 界面 ---------- */

  /* 头像叠放：先给三张脸，剩下的收成 +N */
  const paintStack = (row) => {
    const box = els.stack;
    if (!box) return;
    const list = (row && Array.isArray(row.members)) ? row.members : [];
    if (!list.length) { box.innerHTML = ''; box.hidden = true; return; }
    const shown = list.slice(0, 3);
    const rest = list.length - shown.length;
    box.hidden = false;
    box.innerHTML = shown.map((m) => {
      const name = String(m.name || '岛').trim() || '岛';
      return '<span>' + esc(name.charAt(0)) + '</span>';
    }).join('') + (rest > 0 ? '<span class="is-more">+' + rest + '</span>' : '');
  };

  const paintBar = (row) => {
    if (!els.bar) return;
    if (!row) {
      els.bar.hidden = true;
      paintStack(null);
      document.documentElement.classList.remove('is-in-room');
      return;
    }
    els.bar.hidden = false;
    document.documentElement.classList.add('is-in-room');
    paintStack(row);
    if (els.barName) els.barName.textContent = row.name || '一起听';
    if (els.barMeta) {
      els.barMeta.textContent = (state.host ? '你是主持人' : '主持人 ' + (row.host_name || '岛民'))
        + ' · ' + (row.online || 0) + ' 人在听';
    }
    const s = window.BZMusic.getState();
    if (els.barTrack) els.barTrack.textContent = s.track ? (s.track.title + ' · ' + (s.track.artist || '')) : '还没开始放';
    if (els.barPlay) {
      els.barPlay.textContent = s.playing ? '暂停' : '播放';
      els.barPlay.hidden = !state.host;
    }
    if (els.barLeave) els.barLeave.textContent = state.host ? '结束' : '离开';
  };

  const paintRooms = async () => {
    if (!els.list) return;
    els.list.innerHTML = '<p class="mr-empty">正在找有没有人在听…</p>';
    const data = await request('');
    if (data.error) {
      els.list.innerHTML = '<p class="mr-empty">房间列表暂时读不出来，过一会儿再刷新试试。</p>';
      return;
    }
    state.me = data.me || state.me;
    const rows = Array.isArray(data.rooms) ? data.rooms : [];
    if (!rows.length) {
      els.list.innerHTML = data.signed
        ? '<p class="mr-empty">现在一个人也没在听。你开一个，把链接发给朋友。</p>'
        : '<p class="mr-empty">一起听按音乐平台账号认人：先在右上角「音源」里扫码登录网易云 / QQ 音乐 / 酷狗。</p>';
      return;
    }
    els.list.innerHTML = rows.map((r) => {
      const mine = !!r.mine;
      return '<div class="mr-row">' +
        '<div class="mr-row-main"><b>' + esc(r.name || '一起听') + '</b>' +
          '<span>' + esc(r.host_name || '岛民') + ' 主持 · ' + (r.online || 0) + ' 人在听' +
          (r.playing ? ' · 正在放' : ' · 暂停中') + '</span></div>' +
        '<button class="btn btn--outline btn--sm' + (mine ? ' is-on' : '') + '" type="button" data-join="' + esc(r.id) + '">' +
          (mine ? '回到房间' : '加入') + '</button>' +
      '</div>';
    }).join('');
  };

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const openModal = () => {
    modal.hidden = false;
    document.body.classList.add('is-mr-open');
    say('');
    paintRooms();
  };

  const closeModal = () => {
    modal.hidden = true;
    document.body.classList.remove('is-mr-open');
  };

  /* ---------- 进 / 出房间 ---------- */

  const stopTimers = () => {
    clearInterval(state.poll);
    clearInterval(state.pushTick);
    clearTimeout(state.push);
    state.poll = 0;
    state.pushTick = 0;
    state.tick = 0;
  };

  const startPoll = () => {
    clearInterval(state.poll);
    state.tick = 0;
    state.poll = setInterval(async () => {
      if (!state.id) return;
      state.tick += 1;
      const beat = state.tick % BEAT_EVERY === 0 ? '?beat=1' : '';
      const data = await request('/' + encodeURIComponent(state.id) + beat);
      // 这一次没读成：等下一轮，别把自己踢出房间
      if (data.error) return;
      if (data.ended || !data.room) {
        toast('房间已经结束了');
        leave(true);
        return;
      }
      const row = data.room;
      if (!state.host && isStale(row)) {
        toast('主持人已经离开了，房间散了');
        leave(true);
        return;
      }
      state.row = row;
      if (!state.host) applyRoom(row);
      paintBar(row);
    }, POLL_MS);
  };

  const join = async (id) => {
    if (!state.me && !(await whoami())) {
      say('先在音乐站扫码登录一个平台账号（网易云 / QQ 音乐 / 酷狗），一起听按平台账号认人。');
      return;
    }
    stopTimers();
    const data = await request('/' + encodeURIComponent(id), {
      method: 'POST',
      body: JSON.stringify({ action: 'join' }),
    });
    if (data.error === 'login_required') {
      state.me = null;
      say('平台登录过期了，重新扫码登录一下再进。');
      return;
    }
    if (data.error) { say('没进成，稍等一下再试。'); return; }
    if (data.ended || !data.room) { toast('这个房间已经结束了'); return; }

    state.id = data.room.id;
    state.host = data.room.role === 'host';
    state.row = data.room;
    state.me = data.me || state.me;
    paintBar(state.row);
    closeModal();

    if (state.host) {
      // 主持人一进来就把自己正在放的写上去，别人跟得上
      pushState(true);
      // 每 10 秒补一次进度，也顺便告诉别人「我还活着」
      clearInterval(state.pushTick);
      state.pushTick = setInterval(() => {
        if (state.host && !state.applying) pushState(true);
      }, 10000);
    } else {
      applyRoom(state.row);
    }
    startPoll();
    say('');
  };

  const leave = async (quiet) => {
    const id = state.id;
    const wasHost = state.host;
    stopTimers();
    state.id = null;
    state.host = false;
    state.row = null;
    paintBar(null);

    if (id) {
      // 断网也要先让界面退出来；服务器那边靠超时把空房收掉
      await request('/' + encodeURIComponent(id), {
        method: 'POST',
        body: JSON.stringify({ action: wasHost ? 'end' : 'leave' }),
      });
    }
    if (!quiet) toast(wasHost ? '房间已结束' : '已离开房间');
    if (!modal.hidden) paintRooms();
  };

  const create = async () => {
    if (!state.me && !(await whoami())) {
      say('先在音乐站扫码登录一个平台账号，再开房。');
      return;
    }
    if (state.busy) return;
    state.busy = true;
    if (els.create) { els.create.disabled = true; els.create.textContent = '开房中…'; }
    const s = window.BZMusic.getState();
    const name = ((els.name && els.name.value) || '').trim() || '一起听';
    const data = await request('', {
      method: 'POST',
      body: JSON.stringify({
        name,
        track: s.track || null,
        playing: !!s.playing,
        position_ms: Math.max(0, Math.round((s.position || 0) * 1000)),
      }),
    });
    state.busy = false;
    if (els.create) { els.create.disabled = false; els.create.textContent = '开一个房间'; }
    if (data.error === 'login_required') {
      state.me = null;
      say('平台登录过期了，重新扫码登录一下再开。');
      return;
    }
    if (data.error || !data.room) { say('没开成，稍等一下再试。'); return; }
    if (els.name) els.name.value = '';
    state.me = data.me || state.me;
    join(data.room.id);
  };

  /* ---------- 页面重开时接回自己的房间 ----------
     主持人刷新、或者从别的页面回到音乐站，房间在库里还活着，本地状态却清零了。
     90 秒内还有心跳就悄悄坐回去；早就凉了，就把它收掉。 */
  const resumeHost = async () => {
    if (state.id) return;
    if (!(await whoami())) return;
    const data = await request('');
    if (data.error) return;
    const mine = (data.rooms || []).find((r) => r.mine);
    if (!mine) return;
    if (isStale(mine)) {
      await request('/' + encodeURIComponent(mine.id), {
        method: 'POST',
        body: JSON.stringify({ action: 'end' }),
      });
      return;
    }
    join(mine.id);
  };

  /* ---------- 绑定 ---------- */

  roomBtn.addEventListener('click', openModal);

  modal.addEventListener('click', (e) => {
    if (e.target.closest('[data-mr-close]')) { closeModal(); return; }
    const joinBtn = e.target.closest('[data-join]');
    if (joinBtn) join(joinBtn.dataset.join);
  });

  if (els.create) els.create.addEventListener('click', create);

  if (els.barPlay) {
    els.barPlay.addEventListener('click', () => {
      if (!state.host) return;
      const s = window.BZMusic.getState();
      if (s.playing) window.BZMusic.pause();
      else window.BZMusic.play();
      setTimeout(() => pushState(true), 120);
    });
  }

  if (els.barLeave) {
    els.barLeave.addEventListener('click', () => {
      if (state.host && !confirm('结束这个房间？其他人会一起停下来。')) return;
      leave();
    });
  }

  // 主播在播放器上做了操作，状态栏上的曲名跟着换
  window.BZMusic.on(() => {
    if (state.row) paintBar(state.row);
    if (state.host && !state.applying) pushState(false);
  });

  const toast = (text) => {
    const el = $('#musicToast');
    if (!el) return;
    const span = $('#musicToastText');
    if (span) span.textContent = text;
    el.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(() => { el.hidden = true; }, 2200);
  };

  // 从后台切回来时补一次，免得成员把「切了个标签页」当成主持人跑了
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && state.host) pushState(true);
  });

  resumeHost();
})();
