/* ============================================================
   白鹭洲 · 音乐站「一起听」
   一个人放，其他人跟着听。
   ------------------------------------------------------------
   不依赖 Realtime：房间状态存在 music_rooms 一行里，
   成员每 1.5 秒读一次，用 position_ms + updated_at 算出
   「现在应该放到第几秒」，所以晚进来的人也能对上。
   主持人这边一有播放/暂停/切歌/拖动，就把状态写回去。
   ============================================================ */
import { trackKey } from './track-utils.js';

(() => {
  'use strict';

  const $ = (s) => document.querySelector(s);
  const roomBtn = $('#roomBtn');
  const modal = $('#mrModal');
  if (!roomBtn || !modal || !window.BZMusic) return;

  const cfg = window.BAILUZHOU_BACKEND || {};
  const API = String(cfg.url || '').replace(/\/+$/, '');
  const KEY = String(cfg.anonKey || '');
  const HEADERS = { apikey: KEY, Accept: 'application/json' };
  const ready = !!(API && KEY);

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

  const POLL_MS = 1500;
  const SEEN_MS = 20000;

  const state = {
    id: null,
    host: false,
    row: null,
    poll: 0,
    push: 0,
    lastPush: 0,
    seen: 0,
    unsub: null,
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

  const session = async () => {
    if (!window.BZAuth) return null;
    try {
      const st = await window.BZAuth.ready;
      return st && st.session ? st : null;
    } catch (e) {
      return null;
    }
  };

  const tk = (t) => (t ? trackKey(t) : '');

  /* ---------- 读 ---------- */

  const fetchRoom = async (id) => {
    const res = await fetch(
      API + '/rest/v1/music_rooms?select=*,music_room_members(user_id,name,last_seen)&id=eq.'
        + encodeURIComponent(id || state.id) + '&limit=1',
      { headers: HEADERS, cache: 'no-store' }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows[0] || null : null;
  };

  const fetchRooms = async () => {
    const res = await fetch(
      API + '/rest/v1/music_rooms?select=id,name,host_id,host_name,playing,created_at,music_room_members(user_id,name,last_seen)'
        + '&ended_at=is.null&order=created_at.desc&limit=8',
      { headers: HEADERS, cache: 'no-store' }
    );
    if (!res.ok) return null;
    const rows = await res.json();
    return Array.isArray(rows) ? rows : [];
  };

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
    const st = await session();
    if (!st) return;
    const s = window.BZMusic.getState();
    await st.client.from('music_rooms').update({
      track: s.track || null,
      playing: !!s.playing,
      position_ms: Math.max(0, Math.round((s.position || 0) * 1000)),
    }).eq('id', state.id);
  };

  /* ---------- 成员：把房间状态套到本地播放器上 ---------- */

  const applyRoom = (row) => {
    if (!row || state.host || state.applying) return;
    const track = row.track;
    if (!track || !track.title) return;
    const s = window.BZMusic.getState();
    const same = s.track && tk(s.track) === tk(track);
    const updated = new Date(row.updated_at || row.created_at || Date.now()).getTime();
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
      // 播放器的事件是本地的，给一点点时间再放开，避免把自己算成「变化」写回去
      setTimeout(() => { state.applying = false; }, 60);
    }
  };

  /* ---------- 界面 ---------- */

  const online = (row) => {
    const list = Array.isArray(row.music_room_members) ? row.music_room_members : [];
    const now = Date.now();
    return list.filter((m) => {
      const t = new Date(m.last_seen || 0).getTime();
      return now - t < 60000;
    }).length;
  };

  /* 头像叠放：先给三张脸，剩下的收成 +N */
  const paintStack = (row) => {
    const box = els.stack;
    if (!box) return;
    const now = Date.now();
    const list = (Array.isArray(row && row.music_room_members) ? row.music_room_members : [])
      .filter((m) => now - new Date(m.last_seen || 0).getTime() < 60000);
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
      const n = online(row);
      els.barMeta.textContent = (state.host ? '你是主持人' : '主持人 ' + (row.host_name || '岛民'))
        + ' · ' + n + ' 人在听';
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
    if (!ready) {
      els.list.innerHTML = '<p class="mr-empty">后端还没配置，房间暂时用不了。</p>';
      return;
    }
    els.list.innerHTML = '<p class="mr-empty">正在找有没有人在听…</p>';
    const rows = await fetchRooms();
    if (!rows) {
      els.list.innerHTML = '<p class="mr-empty">房间列表暂时读不出来，过一会儿再刷新试试。</p>';
      return;
    }
    if (!rows.length) {
      els.list.innerHTML = '<p class="mr-empty">现在一个人也没在听。你开一个，把链接发给朋友。</p>';
      return;
    }
    els.list.innerHTML = rows.map((r) => {
      const n = online(r);
      const mine = r.id === state.id;
      return '<div class="mr-row">' +
        '<div class="mr-row-main"><b>' + esc(r.name || '一起听') + '</b>' +
          '<span>' + esc(r.host_name || '岛民') + ' 主持 · ' + n + ' 人在听' +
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
    clearInterval(state.seen);
    clearTimeout(state.push);
    state.poll = 0;
    state.seen = 0;
    if (state.unsub) { state.unsub(); state.unsub = null; }
  };

  const startPoll = () => {
    clearInterval(state.poll);
    state.poll = setInterval(async () => {
      const row = await fetchRoom();
      if (!row) {
        toast('房间已经关了');
        leave(true);
        return;
      }
      state.row = row;
      if (!state.host) applyRoom(row);
      paintBar(row);
    }, POLL_MS);
  };

  const heartbeat = async () => {
    const st = await session();
    if (!st) return;
    await st.client.from('music_room_members')
      .update({ last_seen: new Date().toISOString() })
      .eq('room_id', state.id)
      .eq('user_id', st.session.user.id);
  };

  const join = async (id, host) => {
    if (!ready) { toast('后端还没配置'); return; }
    const st = await session();
    if (!st) {
      say('先登录，才能进房间。');
      return;
    }
    if (!window.BZAuth.isMember()) {
      say('账号还没激活，先在「账号」页兑换邀请码。');
      return;
    }
    stopTimers();
    state.id = id;
    state.host = !!host;
    await st.client.from('music_room_members').upsert({
      room_id: id,
      user_id: st.session.user.id,
      name: (st.profile && st.profile.nickname) || '岛民',
      last_seen: new Date().toISOString(),
    });

    const row = await fetchRoom(id);
    state.row = row;
    paintBar(row);
    closeModal();

    if (state.host) {
      // 开房的人一进来就把自己正在放的写上去，别人跟得上
      pushState(true);
      // 每 10 秒补一次进度，晚进来的人对得更准
      clearInterval(state.pushTick);
      state.pushTick = setInterval(() => {
        if (state.host && !state.applying) pushState(true);
      }, 10000);
    } else {
      applyRoom(row);
    }
    startPoll();
    state.seen = setInterval(heartbeat, SEEN_MS);
    say('');
  };

  const leave = async (quiet) => {
    const id = state.id;
    const st = await session();
    if (id && st) {
      if (state.host) {
        // 主持人走了就把房间收掉，别留一个没人推流的空房
        await st.client.from('music_rooms')
          .update({ ended_at: new Date().toISOString(), playing: false })
          .eq('id', id);
      }
      try {
        await st.client.from('music_room_members').delete()
          .eq('room_id', id)
          .eq('user_id', st.session.user.id);
      } catch (e) { /* 已经不在表里就算了 */ }
    }
    stopTimers();
    clearInterval(state.pushTick);
    state.id = null;
    state.host = false;
    state.row = null;
    paintBar(null);
    if (!quiet) toast('已离开房间');
    if (!modal.hidden) paintRooms();
  };

  const create = async () => {
    if (!ready) { toast('后端还没配置'); return; }
    const st = await session();
    if (!st) { say('先登录，才能开房间。'); return; }
    if (!window.BZAuth.isMember()) { say('账号还没激活，先在「账号」页兑换邀请码。'); return; }
    const name = ((els.name && els.name.value) || '').trim() || '一起听';
    if (state.busy) return;
    state.busy = true;
    if (els.create) { els.create.disabled = true; els.create.textContent = '开房中…'; }
    const s = window.BZMusic.getState();
    const { data, error } = await st.client.from('music_rooms').insert({
      host_id: st.session.user.id,
      name: name.slice(0, 24),
      is_public: true,
      track: s.track || null,
      playing: !!s.playing,
      position_ms: Math.max(0, Math.round((s.position || 0) * 1000)),
    }).select('id').single();
    state.busy = false;
    if (els.create) { els.create.disabled = false; els.create.textContent = '开一个房间'; }
    if (error) { say('没开成：' + error.message); return; }
    if (els.name) els.name.value = '';
    join(data.id, true);
  };

  /* ---------- 绑定 ---------- */

  roomBtn.addEventListener('click', openModal);

  modal.addEventListener('click', (e) => {
    if (e.target.closest('[data-mr-close]')) { closeModal(); return; }
    const joinBtn = e.target.closest('[data-join]');
    if (joinBtn) {
      const id = joinBtn.dataset.join;
      join(id, id === state.id ? state.host : false);
    }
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
})();
