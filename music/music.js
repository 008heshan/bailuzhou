/* ============================================================
   白鹭洲 · 音乐副站
   搜索 / 播放队列 / 我的列表 / 歌词 / 均衡器 / 平台扫码登录
   ============================================================ */
(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const audio = $('#audio');
  const cover = $('#cover');
  const titleEl = $('#trackTitle');
  const artistEl = $('#trackArtist');
  const sourceEl = $('#sourceLabel');
  const curEl = $('#curTime');
  const durEl = $('#durTime');
  const seekBar = $('#seekBar');
  const seekFill = $('#seekFill');
  const playBtn = $('#playBtn');
  const prevBtn = $('#prevBtn');
  const nextBtn = $('#nextBtn');
  const muteBtn = $('#muteBtn');
  const volumeRange = $('#volumeRange');
  const vinylBtn = $('#vinylBtn');
  const hint = $('#deckHint');
  const list = $('#trackList');
  const panel = $('.m-panel');
  const panelTitle = $('#panelTitle');
  const panelEmpty = $('#panelEmpty');
  const backBtn = $('#backBtn');
  const sourceChip = $('#sourceChip');
  const searchShell = $('#searchShell');
  const searchForm = $('#searchForm');
  const searchInput = $('#searchInput');
  const searchClear = $('#searchClear');
  const platformModal = $('#platformModal');
  const platformBtn = $('#platformBtn');
  const platformBtnText = $('#platformBtnText');
  const neteaseLoginBtn = $('#neteaseLoginBtn');
  const neteaseSession = $('#neteaseSession');
  const neteaseAvatar = $('#neteaseAvatar');
  const neteaseName = $('#neteaseName');
  const neteaseMeta = $('#neteaseMeta');
  const neteaseLogout = $('#neteaseLogout');
  const qrPanel = $('#qrPanel');
  const qrBox = $('#qrBox');
  const qrStatus = $('#qrStatus');
  const qrRefresh = $('#qrRefresh');
  const tabQueue = $('#tabQueue');
  const tabSaved = $('#tabSaved');
  const tabLyrics = $('#tabLyrics');
  const savedPanel = $('#savedPanel');
  const playlistList = $('#playlistList');
  const savedCount = $('#savedCount');
  const savedEmpty = $('#savedEmpty');
  const playAllBtn = $('#playAllBtn');
  const lyricsPanel = $('#lyricsPanel');
  const lyricsScroll = $('#lyricsScroll');
  const lyricsLines = $('#lyricsLines');
  const lyricsEmpty = $('#lyricsEmpty');
  const nowLyric = $('#nowLyric');
  const openLyricsBtn = $('#openLyricsBtn');
  const spectrum = $('#spectrum');
  const modeBtn = $('#modeBtn');
  const modeIcon = $('#modeIcon');
  const modeLabel = $('#modeLabel');
  const eqBtn = $('#eqBtn');
  const eqModal = $('#eqModal');
  const eqCard = eqModal.querySelector('.eq-card');
  const eqEnabledInput = $('#eqEnabled');
  const eqPresetSelect = $('#eqPresetSelect');
  const eqSave = $('#eqSave');
  const eqBands = $('#eqBands');
  const eqReset = $('#eqReset');
  const eqBassInput = $('#eqBass');
  const eqTrebleInput = $('#eqTreble');
  const eqNote = $('#eqNote');

  const DEMO = [
    { id: 444323757, title: '我想（正式版）', artist: '法老 / 泠风', album: '东海岸', duration: 253897, cover: '/music/covers/1.jpg' },
    { id: 1325182498, title: 'stranger_think', artist: 'C418', album: '2 years of failure', duration: 247857, cover: '/music/covers/2.jpg' },
    { id: 32358310, title: 'tsuki no koibumi', artist: 'Laura Shigihara / C418', album: 'one', duration: 307031, cover: '/music/covers/3.jpg' },
    { id: 399367351, title: 'Tsuki No Koibumi 2', artist: 'C418 / Laura Shigihara', album: '148', duration: 399977, cover: '/music/covers/4.jpg' },
    { id: 430297457, title: 'Sweden (Caution & Crisis Remix)', artist: 'Caution & Crisis / C418', album: 'Sweden (Remix)', duration: 316418, cover: '/music/covers/5.jpg' },
    { id: 1336871892, title: 'Boss', artist: 'C418', album: '最新热歌慢摇122', duration: 344189, cover: '/music/covers/6.jpg' },
  ];

  const MODES = [
    { id: 'list', label: '列表循环', icon: '↻' },
    { id: 'single', label: '单曲循环', icon: '①' },
    { id: 'shuffle', label: '随机播放', icon: '⇄' },
    { id: 'sequential', label: '顺序播放', icon: '→' },
  ];

  const EQ_BANDS = [
    { f: 31, label: '31' },
    { f: 63, label: '63' },
    { f: 125, label: '125' },
    { f: 250, label: '250' },
    { f: 500, label: '500' },
    { f: 1000, label: '1k' },
    { f: 2000, label: '2k' },
    { f: 4000, label: '4k' },
    { f: 8000, label: '8k' },
    { f: 16000, label: '16k' },
  ];

  const EQ_PRESETS = [
    { id: 'flat', label: '平坦', gains: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0] },
    { id: 'pop', label: '流行', gains: [1, 2, 2, 1, 0, 0, 1, 2, 2, 1] },
    { id: 'rock', label: '摇滚', gains: [3, 3, 2, 0, -1, -1, 1, 2, 3, 3] },
    { id: 'vocal', label: '人声', gains: [-2, -1, 1, 3, 4, 4, 3, 2, 1, 0] },
    { id: 'bass', label: '低音', gains: [6, 5, 4, 2, 0, 0, 0, 0, 0, 0] },
    { id: 'treble', label: '高音', gains: [0, 0, 0, 0, 0, 1, 2, 4, 5, 6] },
  ];

  const FALLBACK_COVER = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#0d131b"/><circle cx="150" cy="150" r="86" fill="none" stroke="#d8b26b" stroke-opacity=".5" stroke-width="2"/><circle cx="150" cy="150" r="10" fill="#d8b26b" fill-opacity=".7"/><text x="150" y="268" text-anchor="middle" fill="#7c8492" font-family="serif" font-size="16">BAILUZHOU</text></svg>'
  );

  const FALLBACK_AVATAR = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#1a222d"/><circle cx="40" cy="32" r="14" fill="#d8b26b" fill-opacity=".65"/><path d="M14 74c4-16 14-24 26-24s22 8 26 24" fill="#d8b26b" fill-opacity=".4"/></svg>'
  );

  function normalizeTrack(track) {
    if (!track || !Number.isFinite(Number(track.id))) return null;
    return {
      id: Number(track.id),
      title: String(track.title || ''),
      artist: String(track.artist || ''),
      album: String(track.album || ''),
      duration: Number(track.duration) || 0,
      fee: Number(track.fee) || 0,
      cover: String(track.cover || ''),
    };
  }

  let queue = DEMO.slice();
  let current = null;
  let currentIndex = 0;
  let lastVolume = 0.8;
  let searchSeq = 0;
  let searchTimer = 0;
  let searchAbort = null;
  let queueTitle = '今日唱片';
  let queueChip = '网易云';
  let queueIsSearch = false;
  let quietPauseUntil = 0;
  let composing = false;
  let sourceRetried = false;

  let mode = 'list';
  try {
    const savedMode = localStorage.getItem('bz:music:mode');
    if (MODES.some((m) => m.id === savedMode)) mode = savedMode;
  } catch (e) { /* 隐私模式 */ }
  let shuffleHistory = [];

  let savedTracks = [];
  try {
    const raw = JSON.parse(localStorage.getItem('bz:music:playlist') || '[]');
    if (Array.isArray(raw)) savedTracks = raw.map(normalizeTrack).filter(Boolean).slice(0, 200);
  } catch (e) { /* 隐私模式 */ }

  let platformUser = null;
  let qrKey = '';
  let qrTimer = 0;
  let qrSeq = 0;
  let qrErrorRetry = 0;
  let qrLibPromise = null;
  let qrPrefetch = null;
  let qrPrefetchPromise = null;
  let qrToken = '';

  let lyricLines = [];
  let lyricIndex = -1;
  let lyricTrackId = null;
  let lyricAbort = null;
  const lyricCache = new Map();

  let audioCtx = null;
  let analyser = null;
  let sourceNode = null;
  let freqData = null;
  let spectrumRAF = 0;
  const spectrumBars = [];
  const spectrumLevels = new Array(28).fill(0);

  let eqGains = EQ_BANDS.map(() => 0);
  let eqBass = 0;
  let eqTreble = 0;
  let eqEnabled = true;
  try {
    const raw = JSON.parse(localStorage.getItem('bz:music:eq') || '[]');
    if (Array.isArray(raw) && raw.length === EQ_BANDS.length) {
      eqGains = raw.map((v) => Math.max(-12, Math.min(12, Number(v) || 0)));
    }
    const boost = JSON.parse(localStorage.getItem('bz:music:eqBoost') || '{}');
    eqBass = Math.max(-12, Math.min(12, Number(boost && boost.bass) || 0));
    eqTreble = Math.max(-12, Math.min(12, Number(boost && boost.treble) || 0));
    eqEnabled = localStorage.getItem('bz:music:eqEnabled') !== '0';
  } catch (e) { /* 隐私模式 */ }
  let eqFilters = [];
  let eqBassFilter = null;
  let eqTrebleFilter = null;

  let seeking = false;
  let seekRatio = 0;

  const fmt = (ms) => {
    if (!Number.isFinite(ms) || ms < 0) return '00:00';
    const total = Math.floor(ms / 1000);
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  };

  const thumb = (url) => {
    if (!url) return '';
    let next = /^http:\/\//.test(url) ? 'https://' + url.slice(7) : url;
    if (/music\.126\.net/.test(next) && !/[?&]param=/.test(next)) {
      next += (next.includes('?') ? '&' : '?') + 'param=200y200';
    }
    return next;
  };

  const audioSrc = (id) => '/api/music/audio?id=' + encodeURIComponent(id) + '&t=' + Date.now();

  const loadSource = (id) => {
    // 切歌会触发一次 pause，别让它把“正在播放/需要登录”的提示覆盖掉
    quietPauseUntil = Date.now() + 600;
    audio.src = audioSrc(id);
    audio.load();
  };

  const isVip = (track) => {
    const fee = Number(track && track.fee);
    return fee === 1 || fee === 4;
  };
  const vipWord = (track) => (Number(track && track.fee) === 4 ? '付费' : 'VIP');

  const setHint = (text, warn) => {
    hint.textContent = text;
    hint.classList.toggle('is-warn', !!warn);
  };

  const setPanelTitle = (text) => {
    queueTitle = text;
    if (!list.hidden) panelTitle.textContent = text;
  };

  const fetchJson = async (url, init) => {
    const options = { cache: 'no-store', ...(init || {}) };
    options.headers = { Accept: 'application/json', ...(options.headers || {}) };
    const res = await fetch(url, options);
    let data = null;
    try { data = await res.json(); } catch (e) { /* 非 JSON */ }
    if (!res.ok) {
      const err = new Error('HTTP ' + res.status);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  };

  /* ---------- 播放状态 ---------- */
  const syncPlaying = () => {
    const playing = !audio.paused && !audio.ended;
    document.body.classList.toggle('is-playing', playing);
    playBtn.setAttribute('aria-label', playing ? '暂停' : '播放');
    if (playing) {
      if (isVip(current)) setHint('正在播放 ' + vipWord(current) + ' 试听片段 · 完整播放待平台授权');
      else setHint('正在播放 · 来自网易云公开曲库');
    }
  };

  const syncActive = () => {
    const id = current ? current.id : null;
    [list, playlistList].forEach((box) => {
      if (!box) return;
      box.querySelectorAll('.track-row').forEach((row) => {
        row.classList.toggle('is-active', Number(row.dataset.id) === id);
      });
    });
  };

  const durationMs = () => (
    Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration * 1000
      : (current ? current.duration : 0)
  );

  const paintSeekTo = (ratio) => {
    const r = Math.max(0, Math.min(1, ratio));
    seekFill.style.width = (r * 100) + '%';
    curEl.textContent = fmt(durationMs() * r);
    seekBar.setAttribute('aria-valuenow', String(Math.round(r * 100)));
  };

  const paintSeek = () => {
    if (seeking) {
      paintSeekTo(seekRatio);
      return;
    }
    const duration = Number.isFinite(audio.duration) && audio.duration > 0
      ? audio.duration * 1000
      : (current ? current.duration : 0);
    const now = (audio.currentTime || 0) * 1000;
    const percent = duration > 0 ? Math.min(100, (now / duration) * 100) : 0;
    seekFill.style.width = percent + '%';
    curEl.textContent = fmt(now);
    durEl.textContent = fmt(duration);
    seekBar.setAttribute('aria-valuenow', String(Math.round(percent)));
  };

  const setCover = (src) => {
    cover.src = src || FALLBACK_COVER;
  };

  const setTrack = (index, autoplay) => {
    const track = queue[index];
    if (!track) return;
    current = track;
    currentIndex = index;
    sourceRetried = false;
    seeking = false;
    seekBar.classList.remove('is-dragging');
    titleEl.textContent = track.title;
    artistEl.textContent = track.artist || '未知艺术家';
    const vip = isVip(track);
    sourceEl.textContent = vip
      ? '网易云 · ' + vipWord(track) + '试听片段'
      : '网易云 · ' + (track.album || '公开曲库');
    setCover(track.cover || FALLBACK_COVER);
    curEl.textContent = '00:00';
    durEl.textContent = fmt(track.duration);
    seekFill.style.width = '0%';
    seekBar.setAttribute('aria-valuenow', '0');
    document.body.classList.remove('is-playing');
    stopSpectrum();
    loadSource(track.id);
    loadLyrics(track.id);
    syncActive();
    if (!lyricsPanel.hidden) panelTitle.textContent = '歌词 · ' + track.title;

    if (vip) {
      setHint(platformUser
        ? vipWord(track) + '试听片段 · 已登录，完整播放待平台授权'
        : vipWord(track) + '试听片段 · 完整播放需平台授权', !platformUser);
    } else {
      setHint('轻触播放 · 这首来自网易云公开曲库');
    }
    if (autoplay) playAudio();
  };

  const playAudio = async () => {
    if (!current) return;
    try {
      ensureAudioGraph();
      const playPromise = audio.play();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      await playPromise;
    } catch (err) {
      document.body.classList.remove('is-playing');
      if (isVip(current)) {
        setHint(vipWord(current) + '试听片段暂时不可用，换一首试试', true);
      } else {
        setHint('这首歌暂时不能播放，换一首试试', true);
      }
    }
  };

  const togglePlay = () => {
    if (!current) {
      if (queue.length) setTrack(0, true);
      return;
    }
    if (audio.paused) playAudio();
    else audio.pause();
  };

  const updateModeUI = () => {
    const item = MODES.find((m) => m.id === mode) || MODES[0];
    modeIcon.textContent = item.icon;
    modeLabel.textContent = item.label;
    modeBtn.title = item.label;
    modeBtn.setAttribute('aria-label', '播放模式：' + item.label);
  };

  const step = (delta, fromEnded) => {
    if (!queue.length) return;
    let index = current ? queue.findIndex((t) => t.id === current.id) : -1;
    if (index < 0) index = currentIndex;
    const count = queue.length;
    const autoplay = fromEnded ? true : !audio.paused;

    if (mode === 'shuffle') {
      if (delta < 0 && shuffleHistory.length) {
        index = shuffleHistory.pop();
      } else {
        let next = index;
        if (count > 1) {
          let guard = 0;
          while (next === index && guard < 20) {
            next = Math.floor(Math.random() * count);
            guard += 1;
          }
        }
        shuffleHistory.push(index);
        if (shuffleHistory.length > 100) shuffleHistory.shift();
        index = next;
      }
      setTrack(index, autoplay);
      return;
    }

    const nextIndex = index + delta;
    if (mode === 'sequential') {
      if (nextIndex < 0 || nextIndex >= count) {
        if (fromEnded) {
          stopSpectrum();
          document.body.classList.remove('is-playing');
          setHint('顺序播放结束', true);
        } else {
          setHint(nextIndex < 0 ? '已经是第一首' : '已经是最后一首', true);
        }
        return;
      }
      setTrack(nextIndex, autoplay);
      return;
    }

    setTrack((nextIndex + count) % count, autoplay);
  };

  modeBtn.addEventListener('click', () => {
    const idx = MODES.findIndex((m) => m.id === mode);
    mode = MODES[(idx + 1) % MODES.length].id;
    shuffleHistory = [];
    updateModeUI();
    try { localStorage.setItem('bz:music:mode', mode); } catch (e) { /* 隐私模式 */ }
    setHint('播放模式：' + (MODES.find((m) => m.id === mode) || MODES[0]).label);
  });

  /* ---------- 列表渲染 ---------- */
  const isSaved = (id) => savedTracks.some((t) => Number(t.id) === Number(id));

  const setActState = (act, track, savedView) => {
    const saved = isSaved(track.id);
    act.textContent = savedView ? '×' : (saved ? '✓' : '+');
    act.classList.toggle('is-added', !savedView && saved);
    const label = savedView || saved ? '从播放列表移除' : '加入播放列表';
    act.setAttribute('aria-label', label);
    act.title = label;
  };

  const buildRow = (track, index, opts) => {
    const savedView = !!(opts && opts.saved);
    const row = document.createElement('div');
    row.className = 'track-row';
    row.dataset.id = String(track.id);
    row.setAttribute('role', 'button');
    row.tabIndex = 0;

    const num = document.createElement('span');
    num.className = 'track-index';
    num.textContent = String(index + 1).padStart(2, '0');

    let art;
    if (track.cover) {
      art = document.createElement('img');
      art.className = 'track-cover';
      art.src = thumb(track.cover);
      art.alt = '';
      art.loading = 'lazy';
      art.width = 42;
      art.height = 42;
      art.addEventListener('error', () => {
        art.replaceWith(makeFallbackArt());
      }, { once: true });
    } else {
      art = makeFallbackArt();
    }

    const text = document.createElement('span');
    text.className = 'track-text';
    const name = document.createElement('b');
    name.textContent = track.title;
    const meta = document.createElement('small');
    meta.textContent = (track.artist || '未知艺术家') + (track.album ? ' · ' + track.album : '');
    text.append(name, meta);

    const endGroup = document.createElement('span');
    endGroup.className = 'track-end';

    const end = document.createElement('span');
    end.className = 'track-dur';
    if (isVip(track)) {
      end.classList.add('is-vip');
      end.textContent = vipWord(track);
      end.title = vipWord(track) + '曲目提供试听片段';
    } else {
      end.textContent = fmt(track.duration);
    }

    const bars = document.createElement('span');
    bars.className = 'track-bars';
    bars.setAttribute('aria-hidden', 'true');
    bars.innerHTML = '<i></i><i></i><i></i>';

    const act = document.createElement('button');
    act.type = 'button';
    act.className = 'track-act';
    act.dataset.saveId = String(track.id);
    setActState(act, track, savedView);

    endGroup.append(end, bars, act);
    row.append(num, art, text, endGroup);

    const activate = () => {
      if (savedView) {
        playSaved(index);
      } else if (current && Number(current.id) === Number(track.id)) {
        togglePlay();
      } else {
        setTrack(index, true);
      }
    };
    row.addEventListener('click', activate);
    row.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        activate();
      }
    });
    act.addEventListener('click', (e) => {
      e.stopPropagation();
      if (savedView) removeSaved(track);
      else toggleSaved(track);
    });
    return row;
  };

  function makeFallbackArt() {
    const span = document.createElement('span');
    span.className = 'track-cover-fallback';
    span.setAttribute('aria-hidden', 'true');
    span.textContent = '♪';
    return span;
  }

  const renderQueue = () => {
    const frag = document.createDocumentFragment();
    queue.forEach((track, index) => frag.appendChild(buildRow(track, index)));
    list.replaceChildren(frag);
    panelEmpty.hidden = list.hidden || queue.length > 0;
    if (!queue.length) {
      panelEmpty.querySelector('p').textContent = '没有找到相关曲目，换个关键词试试。';
    }
    syncActive();
  };

  const refreshSaveButtons = () => {
    document.querySelectorAll('.track-act[data-save-id]').forEach((act) => {
      const id = Number(act.dataset.saveId);
      const inSaved = !!act.closest('#playlistList');
      const saved = isSaved(id);
      act.textContent = inSaved ? '×' : (saved ? '✓' : '+');
      act.classList.toggle('is-added', !inSaved && saved);
      const label = inSaved || saved ? '从播放列表移除' : '加入播放列表';
      act.setAttribute('aria-label', label);
      act.title = label;
    });
  };

  const persistSaved = () => {
    try { localStorage.setItem('bz:music:playlist', JSON.stringify(savedTracks)); } catch (e) { /* 隐私模式 */ }
  };

  const renderSaved = () => {
    const frag = document.createDocumentFragment();
    savedTracks.forEach((track, index) => frag.appendChild(buildRow(track, index, { saved: true })));
    playlistList.replaceChildren(frag);
    savedCount.textContent = savedTracks.length + ' 首';
    playAllBtn.disabled = !savedTracks.length;
    savedEmpty.hidden = savedTracks.length > 0;
    playlistList.hidden = !savedTracks.length;
    refreshSaveButtons();
    syncActive();
  };

  function toggleSaved(track) {
    const id = Number(track.id);
    const idx = savedTracks.findIndex((t) => Number(t.id) === id);
    if (idx >= 0) {
      savedTracks.splice(idx, 1);
      setHint('已从播放列表移除');
    } else {
      const next = normalizeTrack(track);
      if (!next) return;
      savedTracks.unshift(next);
      savedTracks = savedTracks.slice(0, 200);
      setHint('已加入播放列表 · 共 ' + savedTracks.length + ' 首');
    }
    persistSaved();
    renderSaved();
  }

  function removeSaved(track) {
    const id = Number(track.id);
    savedTracks = savedTracks.filter((t) => Number(t.id) !== id);
    persistSaved();
    renderSaved();
    setHint('已从播放列表移除');
  }

  function playSaved(index) {
    if (!savedTracks.length) return;
    queue = savedTracks.slice();
    queueTitle = '我的播放列表';
    queueChip = '本地列表';
    queueIsSearch = false;
    shuffleHistory = [];
    renderQueue();
    setTrack(index, true);
    switchPanelTab('queue');
  }

  playAllBtn.addEventListener('click', () => {
    if (!savedTracks.length) return;
    queue = savedTracks.slice();
    queueTitle = '我的播放列表';
    queueChip = '本地列表';
    queueIsSearch = false;
    shuffleHistory = [];
    renderQueue();
    setTrack(0, true);
    switchPanelTab('queue');
  });

  /* ---------- 搜索 ---------- */
  const renderSearchLoading = () => {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 5; i += 1) {
      const row = document.createElement('div');
      row.className = 'track-row is-skeleton';
      row.innerHTML = '<span class="track-index">--</span><span class="sk sk-cover"></span><span class="track-text"><span class="sk sk-line"></span><span class="sk sk-line short"></span></span><span class="track-end"><span class="track-dur">--:--</span></span>';
      frag.appendChild(row);
    }
    list.replaceChildren(frag);
    panelEmpty.hidden = true;
  };

  const showDemo = () => {
    searchSeq += 1;
    queue = DEMO.slice();
    queueTitle = '今日唱片';
    queueChip = '网易云';
    queueIsSearch = false;
    shuffleHistory = [];
    sourceChip.innerHTML = '<i aria-hidden="true"></i>网易云';
    backBtn.hidden = true;
    panelEmpty.hidden = true;
    searchShell.classList.remove('is-loading');
    renderQueue();
    switchPanelTab('queue');
    searchClear.hidden = !searchInput.value;
  };

  const renderSearchResults = (songs, q, upstream) => {
    queue = songs.map((s) => ({
      id: Number(s.id),
      title: s.name,
      artist: s.artist,
      album: s.album,
      duration: s.duration,
      fee: Number(s.fee) || 0,
      cover: s.cover,
    }));
    queueChip = '网易云 · 搜索';
    queueIsSearch = true;
    shuffleHistory = [];
    const label = q.length > 12 ? '搜索 · ' + q.slice(0, 12) + '…' : '搜索 · ' + q;
    setPanelTitle(label);
    if (!list.hidden) sourceChip.innerHTML = '<i aria-hidden="true"></i>网易云 · 搜索';
    backBtn.hidden = list.hidden ? true : false;
    renderQueue();
    if (!queue.length) {
      panelEmpty.hidden = false;
      panelEmpty.querySelector('p').textContent = upstream === 'error'
        ? '搜索暂时没有接通，稍后再试。'
        : '没有找到「' + q + '」，换个关键词试试。';
    }
  };

  const runSearch = async () => {
    const q = searchInput.value.trim();
    if (!q) {
      showDemo();
      return;
    }
    if (searchAbort) searchAbort.abort();
    searchAbort = new AbortController();
    const seq = ++searchSeq;
    queueIsSearch = true;
    queueChip = '网易云 · 搜索';
    switchPanelTab('queue');
    searchShell.classList.add('is-loading');
    panelTitle.textContent = '正在搜索…';
    sourceChip.innerHTML = '<i aria-hidden="true"></i>网易云 · 搜索';
    backBtn.hidden = false;
    renderSearchLoading();
    list.setAttribute('aria-busy', 'true');

    try {
      const res = await fetch('/api/music/search?q=' + encodeURIComponent(q), {
        signal: searchAbort.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => ({}));
      if (seq !== searchSeq) return;
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const songs = Array.isArray(data.songs) ? data.songs : [];
      renderSearchResults(songs, q, data.upstream);
      if (songs.length) {
        const vipCount = songs.filter(isVip).length;
        if (vipCount === songs.length) {
          setHint('找到 ' + songs.length + ' 首 VIP/付费曲目 · 可试听片段', true);
        } else if (vipCount > 0) {
          setHint('找到 ' + songs.length + ' 首曲目 · VIP/付费曲目提供试听片段');
        } else {
          setHint('找到 ' + songs.length + ' 首曲目，轻触列表试听');
        }
      } else {
        setHint(data.upstream === 'error' ? '网易云那边没有响应，稍后再试' : '没有找到「' + q + '」', true);
      }
    } catch (err) {
      if (err.name === 'AbortError' || seq !== searchSeq) return;
      queue = [];
      setPanelTitle('搜索失败');
      renderQueue();
      panelEmpty.hidden = false;
      panelEmpty.querySelector('p').textContent = '网易云那边没有响应，稍后再试。';
      setHint('搜索没有接通，检查网络后再试', true);
    } finally {
      if (seq === searchSeq) {
        searchShell.classList.remove('is-loading');
        list.removeAttribute('aria-busy');
      }
    }
  };

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(searchTimer);
    runSearch();
  });
  searchInput.addEventListener('compositionstart', () => { composing = true; });
  searchInput.addEventListener('compositionend', () => {
    composing = false;
    searchInput.dispatchEvent(new Event('input', { bubbles: true }));
  });
  searchInput.addEventListener('input', () => {
    searchClear.hidden = !searchInput.value;
    clearTimeout(searchTimer);
    if (composing) return;
    const q = searchInput.value.trim();
    if (!q) {
      if (searchAbort) searchAbort.abort();
      showDemo();
      return;
    }
    searchTimer = window.setTimeout(runSearch, 420);
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchClear.hidden = true;
    if (searchAbort) searchAbort.abort();
    showDemo();
    searchInput.focus();
  });
  backBtn.addEventListener('click', () => {
    searchInput.value = '';
    searchClear.hidden = true;
    if (searchAbort) searchAbort.abort();
    showDemo();
  });

  /* ---------- 音量 ---------- */
  const setVolume = (value, silent) => {
    const v = Math.max(0, Math.min(1, value));
    audio.volume = v;
    if (v > 0) lastVolume = v;
    volumeRange.value = String(Math.round(v * 100));
    volumeRange.style.setProperty('--vol', (v * 100).toFixed(0) + '%');
    const muted = v === 0;
    document.body.classList.toggle('is-muted', muted);
    muteBtn.setAttribute('aria-label', muted ? '取消静音' : '静音');
    if (!silent) {
      try { localStorage.setItem('bz:music:volume', String(v)); } catch (e) { /* 隐私模式 */ }
    }
  };

  const toggleMute = () => {
    if (audio.volume > 0) {
      lastVolume = audio.volume;
      setVolume(0);
    } else {
      setVolume(lastVolume || 0.8);
    }
  };

  muteBtn.addEventListener('click', toggleMute);
  volumeRange.addEventListener('input', () => setVolume(Number(volumeRange.value) / 100));

  /* ---------- 播放控制 / 进度拖动 ---------- */
  playBtn.addEventListener('click', togglePlay);
  vinylBtn.addEventListener('click', togglePlay);
  prevBtn.addEventListener('click', () => {
    if (audio.currentTime > 3) {
      audio.currentTime = 0;
      return;
    }
    step(-1);
  });
  nextBtn.addEventListener('click', () => step(1));

  const ratioFromEvent = (e) => {
    const rect = seekBar.getBoundingClientRect();
    return Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
  };

  seekBar.addEventListener('pointerdown', (e) => {
    if (!durationMs()) return;
    seeking = true;
    seekRatio = ratioFromEvent(e);
    seekBar.classList.add('is-dragging');
    try { seekBar.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    paintSeekTo(seekRatio);
    e.preventDefault();
  });
  seekBar.addEventListener('pointermove', (e) => {
    if (!seeking) return;
    seekRatio = ratioFromEvent(e);
    paintSeekTo(seekRatio);
  });
  const finishSeek = (e) => {
    if (!seeking) return;
    seeking = false;
    seekBar.classList.remove('is-dragging');
    try { seekBar.releasePointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    const duration = audio.duration || 0;
    if (duration > 0) {
      audio.currentTime = seekRatio * duration;
      paintSeek();
      paintLyrics(audio.currentTime * 1000, true);
    }
  };
  seekBar.addEventListener('pointerup', finishSeek);
  seekBar.addEventListener('pointercancel', finishSeek);

  seekBar.addEventListener('keydown', (e) => {
    const duration = audio.duration || 0;
    if (!duration) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      audio.currentTime = Math.max(0, Math.min(duration, audio.currentTime + (e.key === 'ArrowRight' ? 5 : -5)));
      paintSeek();
      paintLyrics(audio.currentTime * 1000, true);
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      audio.currentTime = e.key === 'Home' ? 0 : duration;
      paintSeek();
      paintLyrics(audio.currentTime * 1000, true);
    }
  });

  audio.addEventListener('play', () => {
    syncPlaying();
    startSpectrum();
  });
  audio.addEventListener('playing', () => {
    sourceRetried = false;
    syncPlaying();
    startSpectrum();
  });
  audio.addEventListener('pause', () => {
    syncPlaying();
    stopSpectrum();
    if (Date.now() < quietPauseUntil) return;
    setHint('已暂停 · 轻触唱片继续');
  });
  audio.addEventListener('timeupdate', () => {
    paintSeek();
    if (!seeking) paintLyrics(audio.currentTime * 1000);
  });
  audio.addEventListener('loadedmetadata', paintSeek);
  audio.addEventListener('ended', () => {
    const idx = current ? queue.findIndex((t) => Number(t.id) === Number(current.id)) : currentIndex;
    if (mode === 'single') {
      audio.currentTime = 0;
      playAudio();
      return;
    }
    if (mode === 'sequential' && queue.length && idx >= queue.length - 1) {
      stopSpectrum();
      document.body.classList.remove('is-playing');
      setHint('顺序播放结束', true);
      return;
    }
    step(1, true);
  });
  audio.addEventListener('waiting', () => setHint('缓冲中…'));
  audio.addEventListener('error', () => {
    document.body.classList.remove('is-playing');
    stopSpectrum();
    if (current && !sourceRetried) {
      sourceRetried = true;
      setHint('音源连接中断，正在重新连接…');
      loadSource(current.id);
      playAudio();
      return;
    }
    if (isVip(current)) {
      setHint(vipWord(current) + '试听片段暂时不可用，换一首试试', true);
    } else {
      setHint('这首歌暂时没有可用音源，换一首试试', true);
    }
    syncActive();
  });
  audio.addEventListener('volumechange', () => {
    volumeRange.style.setProperty('--vol', ((audio.volume || 0) * 100).toFixed(0) + '%');
    document.body.classList.toggle('is-muted', audio.volume === 0);
  });
  cover.addEventListener('error', () => {
    if (cover.src !== FALLBACK_COVER) cover.src = FALLBACK_COVER;
  });

  /* ---------- 真实频谱 / 均衡器音频链 ---------- */
  for (let i = 0; i < 28; i += 1) {
    const bar = document.createElement('i');
    bar.style.height = '3px';
    bar.style.opacity = '0.45';
    spectrum.appendChild(bar);
    spectrumBars.push(bar);
  }

  const enableFallbackSpectrum = () => {
    spectrum.classList.add('is-fallback');
    spectrumBars.forEach((bar) => {
      bar.style.height = '100%';
      bar.style.opacity = '0.55';
      if (!bar.dataset.anim) {
        bar.dataset.anim = '1';
        bar.style.animationDelay = (-Math.random() * 1.2).toFixed(2) + 's';
        bar.style.animationDuration = (0.8 + Math.random() * 0.7).toFixed(2) + 's';
      }
    });
  };

  const ensureAudioGraph = () => {
    if (audioCtx) return true;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      enableFallbackSpectrum();
      return false;
    }
    try {
      audioCtx = new Ctx();
      sourceNode = audioCtx.createMediaElementSource(audio);
      eqFilters = EQ_BANDS.map((band, i) => {
        const filter = audioCtx.createBiquadFilter();
        filter.type = i === 0 ? 'lowshelf' : (i === EQ_BANDS.length - 1 ? 'highshelf' : 'peaking');
        filter.frequency.value = band.f;
        filter.Q.value = 1.0;
        filter.gain.value = eqEnabled ? eqGains[i] : 0;
        return filter;
      });
      eqBassFilter = audioCtx.createBiquadFilter();
      eqBassFilter.type = 'lowshelf';
      eqBassFilter.frequency.value = 120;
      eqBassFilter.gain.value = eqEnabled ? eqBass : 0;
      eqTrebleFilter = audioCtx.createBiquadFilter();
      eqTrebleFilter.type = 'highshelf';
      eqTrebleFilter.frequency.value = 6000;
      eqTrebleFilter.gain.value = eqEnabled ? eqTreble : 0;
      let node = sourceNode;
      eqFilters.forEach((filter) => {
        node.connect(filter);
        node = filter;
      });
      node.connect(eqBassFilter);
      node = eqBassFilter;
      node.connect(eqTrebleFilter);
      node = eqTrebleFilter;
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.35;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      node.connect(analyser);
      analyser.connect(audioCtx.destination);
      spectrum.classList.remove('is-fallback');
      return true;
    } catch (e) {
      audioCtx = null;
      analyser = null;
      sourceNode = null;
      eqFilters = [];
      eqBassFilter = null;
      eqTrebleFilter = null;
      enableFallbackSpectrum();
      return false;
    }
  };

  const drawSpectrum = () => {
    if (!analyser || !freqData) return;
    analyser.getByteFrequencyData(freqData);
    const n = spectrumBars.length;
    for (let i = 0; i < n; i += 1) {
      const t = n > 1 ? i / (n - 1) : 0;
      const idx = Math.min(
        freqData.length - 1,
        Math.max(1, Math.round(1 + Math.pow(t, 1.5) * (freqData.length * 0.7)))
      );
      const v = freqData[idx] / 255;
      const target = Math.pow(v, 1.05);
      const currentLevel = spectrumLevels[i] || 0;
      // 起音直接顶上去，回落快，避免软绵绵的滞后
      const next = target >= currentLevel ? target : currentLevel * 0.52;
      spectrumLevels[i] = next;
      const h = Math.max(3, Math.round(next * 42));
      spectrumBars[i].style.height = h + 'px';
      spectrumBars[i].style.opacity = String((0.35 + next * 0.65).toFixed(2));
    }
    if (!audio.paused) spectrumRAF = window.requestAnimationFrame(drawSpectrum);
  };

  const startSpectrum = () => {
    if (!ensureAudioGraph()) return;
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    cancelAnimationFrame(spectrumRAF);
    spectrumRAF = window.requestAnimationFrame(drawSpectrum);
  };

  const stopSpectrum = () => {
    cancelAnimationFrame(spectrumRAF);
    spectrumRAF = 0;
    spectrumLevels.fill(0);
    if (!spectrum.classList.contains('is-fallback')) {
      spectrumBars.forEach((bar) => {
        bar.style.height = '3px';
        bar.style.opacity = '0.45';
      });
    }
  };

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !audio.paused) startSpectrum();
  });

  /* ---------- 歌词 ---------- */
  const parseLrcText = (text) => {
    const map = new Map();
    const tag = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
    (text || '').split(/\r?\n/).forEach((line) => {
      const stamps = [];
      tag.lastIndex = 0;
      let m = tag.exec(line);
      while (m) {
        const min = Number(m[1]);
        const sec = Number(m[2]);
        const frac = m[3] ? Number('0.' + m[3]) : 0;
        stamps.push(Math.round((min * 60 + sec + frac) * 1000));
        m = tag.exec(line);
      }
      if (!stamps.length) return;
      const body = line.replace(tag, '').trim();
      if (!body) return;
      stamps.forEach((t) => map.set(t, body));
    });
    return map;
  };

  const parseLyrics = (lrc, tlyric) => {
    const main = parseLrcText(lrc);
    const trans = Array.from(parseLrcText(tlyric).entries());
    return Array.from(main.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([t, text]) => {
        let tr = '';
        for (let i = 0; i < trans.length; i += 1) {
          if (Math.abs(trans[i][0] - t) < 350) { tr = trans[i][1]; break; }
        }
        return { t, text, tr };
      });
  };

  const centerLyricsPadding = () => {
    const height = lyricsScroll.clientHeight;
    if (!height) return;
    const pad = Math.max(22, Math.round(height / 2 - 24));
    lyricsLines.style.paddingTop = pad + 'px';
    lyricsLines.style.paddingBottom = pad + 'px';
  };

  const applyLyrics = (lines) => {
    lyricLines = lines;
    lyricIndex = -1;
    lyricsLines.replaceChildren();
    if (!lines.length) {
      lyricsScroll.hidden = true;
      lyricsEmpty.hidden = false;
      lyricsEmpty.textContent = '纯音乐，请欣赏。';
      nowLyric.textContent = '纯音乐，请欣赏。';
      nowLyric.classList.remove('has-line');
      return;
    }

    const frag = document.createDocumentFragment();
    lines.forEach((line) => {
      const p = document.createElement('p');
      p.className = 'lyric-line';
      p.textContent = line.text;
      if (line.tr && line.tr !== line.text) {
        const tr = document.createElement('span');
        tr.className = 'lyric-tr';
        tr.textContent = line.tr;
        p.appendChild(tr);
      }
      frag.appendChild(p);
    });
    lyricsLines.appendChild(frag);
    lyricsScroll.hidden = false;
    lyricsEmpty.hidden = true;
    centerLyricsPadding();
    paintLyrics(audio.currentTime * 1000, true);
  };

  const loadLyrics = async (id) => {
    lyricTrackId = id;
    lyricIndex = -1;
    lyricLines = [];
    lyricsLines.replaceChildren();
    lyricsScroll.hidden = true;
    lyricsEmpty.hidden = false;
    lyricsEmpty.textContent = '正在加载歌词…';
    nowLyric.textContent = '歌词加载中…';
    nowLyric.classList.remove('has-line');

    if (lyricAbort) lyricAbort.abort();
    if (lyricCache.has(id)) {
      applyLyrics(lyricCache.get(id));
      return;
    }

    lyricAbort = new AbortController();
    try {
      const res = await fetch('/api/music/lyric?id=' + encodeURIComponent(id), {
        signal: lyricAbort.signal,
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (lyricTrackId !== id) return;
      const parsed = parseLyrics(data.lrc, data.tlyric);
      lyricCache.set(id, parsed);
      applyLyrics(parsed);
    } catch (err) {
      if (err.name === 'AbortError' || lyricTrackId !== id) return;
      lyricCache.set(id, []);
      applyLyrics([]);
      lyricsEmpty.textContent = '歌词暂时没有接通。';
    }
  };

  function paintLyrics(ms, force) {
    if (!lyricLines.length) return;
    let lo = 0;
    let hi = lyricLines.length - 1;
    let idx = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (lyricLines[mid].t <= ms + 200) {
        idx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (!force && idx === lyricIndex) return;

    const nodes = lyricsLines.children;
    const prev = lyricsLines.querySelector('.lyric-line.is-current');
    if (prev) prev.classList.remove('is-current');
    lyricIndex = idx;

    for (let i = 0; i < nodes.length; i += 1) {
      nodes[i].classList.toggle('is-near', Math.abs(i - idx) === 1);
    }

    if (idx >= 0 && nodes[idx]) {
      nodes[idx].classList.add('is-current');
      const line = lyricLines[idx];
      nowLyric.textContent = line.text || line.tr || '';
      nowLyric.classList.add('has-line');
      if (!lyricsPanel.hidden) {
        const viewRect = lyricsScroll.getBoundingClientRect();
        const lineRect = nodes[idx].getBoundingClientRect();
        const target = lyricsScroll.scrollTop
          + (lineRect.top - viewRect.top)
          - lyricsScroll.clientHeight / 2
          + lineRect.height / 2;
        lyricsScroll.scrollTo({ top: Math.max(0, target), behavior: force ? 'auto' : 'smooth' });
      }
    } else {
      nowLyric.textContent = '前奏…';
      nowLyric.classList.remove('has-line');
    }
  }

  /* ---------- 面板切换 ---------- */
  function switchPanelTab(name, opts) {
    const isQueue = name === 'queue';
    const isSaved = name === 'saved';
    const isLyrics = name === 'lyrics';
    tabQueue.classList.toggle('is-active', isQueue);
    tabSaved.classList.toggle('is-active', isSaved);
    tabLyrics.classList.toggle('is-active', isLyrics);
    tabQueue.setAttribute('aria-selected', String(isQueue));
    tabSaved.setAttribute('aria-selected', String(isSaved));
    tabLyrics.setAttribute('aria-selected', String(isLyrics));
    list.hidden = !isQueue;
    savedPanel.hidden = !isSaved;
    lyricsPanel.hidden = !isLyrics;
    panelEmpty.hidden = !isQueue || queue.length > 0;

    if (isQueue) {
      panelTitle.textContent = queueTitle;
      backBtn.hidden = !queueIsSearch;
      sourceChip.innerHTML = '<i aria-hidden="true"></i>' + queueChip;
    } else if (isSaved) {
      panelTitle.textContent = '我的播放列表';
      backBtn.hidden = true;
      sourceChip.innerHTML = '<i aria-hidden="true"></i>本地收藏';
      renderSaved();
    } else {
      panelTitle.textContent = current ? '歌词 · ' + current.title : '歌词';
      backBtn.hidden = true;
      sourceChip.innerHTML = '<i aria-hidden="true"></i>' + queueChip;
      window.requestAnimationFrame(() => {
        centerLyricsPadding();
        paintLyrics(audio.currentTime * 1000, true);
      });
    }
    if (opts && opts.scroll) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  tabQueue.addEventListener('click', () => switchPanelTab('queue'));
  tabSaved.addEventListener('click', () => switchPanelTab('saved'));
  tabLyrics.addEventListener('click', () => switchPanelTab('lyrics'));
  openLyricsBtn.addEventListener('click', () => {
    switchPanelTab('lyrics', { scroll: window.innerWidth <= 980 });
    tabLyrics.focus({ preventScroll: true });
  });
  window.addEventListener('resize', () => {
    centerLyricsPadding();
    if (!lyricsPanel.hidden) paintLyrics(audio.currentTime * 1000, true);
  });

  /* ---------- 均衡器 ---------- */
  const formatGain = (v) => (v > 0 ? '+' : '') + v;

  const persistEq = () => {
    try {
      localStorage.setItem('bz:music:eq', JSON.stringify(eqGains));
      localStorage.setItem('bz:music:eqBoost', JSON.stringify({ bass: eqBass, treble: eqTreble }));
      localStorage.setItem('bz:music:eqEnabled', eqEnabled ? '1' : '0');
    } catch (e) { /* 隐私模式 */ }
  };

  const updateEqUI = () => {
    eqBands.querySelectorAll('input[type="range"]').forEach((input, i) => {
      input.value = String(eqGains[i]);
      input.setAttribute('aria-valuetext', formatGain(eqGains[i]) + ' dB');
      input.title = EQ_BANDS[i].label + ' Hz · ' + formatGain(eqGains[i]) + ' dB';
    });
    eqBassInput.value = String(eqBass);
    eqTrebleInput.value = String(eqTreble);
    eqEnabledInput.checked = eqEnabled;
    const preset = EQ_PRESETS.find((p) => p.gains.every((v, i) => v === eqGains[i]));
    eqPresetSelect.value = preset ? preset.id : 'custom';
    const changed = (!preset || preset.id !== 'flat') || eqBass !== 0 || eqTreble !== 0;
    eqNote.textContent = !eqEnabled ? '已关闭' : (preset ? preset.label : '自定义');
    eqCard.classList.toggle('is-off', !eqEnabled);
    eqBtn.classList.toggle('is-on', eqEnabled && changed);
  };

  const applyEq = () => {
    if (audioCtx) {
      eqFilters.forEach((filter, i) => {
        try { filter.gain.setValueAtTime(eqEnabled ? eqGains[i] : 0, audioCtx.currentTime); } catch (e) { /* ignore */ }
      });
      if (eqBassFilter) {
        try { eqBassFilter.gain.setValueAtTime(eqEnabled ? eqBass : 0, audioCtx.currentTime); } catch (e) { /* ignore */ }
      }
      if (eqTrebleFilter) {
        try { eqTrebleFilter.gain.setValueAtTime(eqEnabled ? eqTreble : 0, audioCtx.currentTime); } catch (e) { /* ignore */ }
      }
    }
    persistEq();
    updateEqUI();
  };

  const buildEqUI = () => {
    eqBands.replaceChildren();
    EQ_BANDS.forEach((band, i) => {
      const wrap = document.createElement('div');
      wrap.className = 'eq-band';
      const input = document.createElement('input');
      input.type = 'range';
      input.min = '-12';
      input.max = '12';
      input.step = '1';
      input.id = 'eqBand' + i;
      input.value = String(eqGains[i]);
      input.setAttribute('aria-label', band.label + ' Hz 增益');
      const label = document.createElement('label');
      label.htmlFor = input.id;
      label.textContent = band.label;
      input.addEventListener('input', () => {
        eqGains[i] = Number(input.value);
        eqPresetSelect.value = 'custom';
        applyEq();
      });
      wrap.append(input, label);
      eqBands.appendChild(wrap);
    });

    eqPresetSelect.addEventListener('change', () => {
      const preset = EQ_PRESETS.find((p) => p.id === eqPresetSelect.value);
      if (!preset) {
        updateEqUI();
        return;
      }
      eqGains = preset.gains.slice();
      applyEq();
    });

    eqEnabledInput.addEventListener('change', () => {
      eqEnabled = eqEnabledInput.checked;
      applyEq();
    });

    eqBassInput.addEventListener('input', () => {
      eqBass = Number(eqBassInput.value);
      applyEq();
    });
    eqTrebleInput.addEventListener('input', () => {
      eqTreble = Number(eqTrebleInput.value);
      applyEq();
    });

    let saveTimer = 0;
    eqSave.addEventListener('click', () => {
      persistEq();
      eqSave.textContent = '已保存';
      eqSave.classList.add('is-saved');
      clearTimeout(saveTimer);
      saveTimer = window.setTimeout(() => {
        eqSave.textContent = '保存';
        eqSave.classList.remove('is-saved');
      }, 1400);
      setHint('均衡器设置已保存');
    });

    updateEqUI();
  };

  const openEq = () => {
    eqModal.hidden = false;
    document.body.style.overflow = 'hidden';
    eqBtn.setAttribute('aria-expanded', 'true');
    const close = eqModal.querySelector('.platform-close');
    if (close) close.focus();
  };
  const closeEq = () => {
    eqModal.hidden = true;
    document.body.style.overflow = '';
    eqBtn.setAttribute('aria-expanded', 'false');
  };

  eqBtn.addEventListener('click', openEq);
  eqReset.addEventListener('click', () => {
    eqGains = EQ_BANDS.map(() => 0);
    eqBass = 0;
    eqTreble = 0;
    eqEnabled = true;
    applyEq();
  });
  eqModal.querySelectorAll('[data-eq-close]').forEach((el) => el.addEventListener('click', closeEq));

  /* ---------- 平台登录 ---------- */
  const setPlatformUser = (user) => {
    platformUser = user || null;
    const signed = !!platformUser;
    platformBtn.classList.toggle('is-signed', signed);
    platformBtnText.textContent = signed ? '已登录' : '平台接入';
    neteaseSession.hidden = !signed;
    neteaseLoginBtn.hidden = signed;

    if (signed) {
      neteaseAvatar.src = platformUser.avatar || FALLBACK_AVATAR;
      neteaseAvatar.onerror = () => { neteaseAvatar.src = FALLBACK_AVATAR; };
      neteaseName.textContent = platformUser.nickname || '网易云用户';
      neteaseMeta.textContent = Number(platformUser.vipType) > 0
        ? 'VIP 账号 · 凭证已保存在服务端'
        : '凭证已保存在服务端';
      closeQr(true);
    }
  };

  const refreshPlatformSession = async () => {
    try {
      const data = await fetchJson('/api/music/auth/me');
      setPlatformUser(data && data.loggedIn ? data.user : null);
    } catch (e) {
      /* 网络失败时保留当前显示，不把已登录误判成退出 */
    }
  };

  const loadQrLib = () => {
    if (window.QRCode) return Promise.resolve();
    if (!qrLibPromise) {
      qrLibPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/music/qrcode.min.js';
        s.async = true;
        s.onload = () => (window.QRCode ? resolve() : reject(new Error('qr_lib')));
        s.onerror = () => reject(new Error('qr_lib'));
        document.head.appendChild(s);
      });
    }
    return qrLibPromise;
  };

  const fetchQrKey = async () => {
    const data = await fetchJson('/api/music/auth/netease/qr', {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
    });
    if (!data || !data.key || !data.url) throw new Error('no_key');
    return { key: data.key, url: data.url, token: data.token || '', ts: Date.now() };
  };

  const prefetchQr = () => {
    if (platformUser) return Promise.resolve(null);
    if (qrPrefetch && Date.now() - qrPrefetch.ts < 90000) return Promise.resolve(qrPrefetch);
    if (!qrPrefetchPromise) {
      qrPrefetchPromise = fetchQrKey()
        .then((data) => { qrPrefetch = data; return data; })
        .catch(() => null)
        .finally(() => { qrPrefetchPromise = null; });
    }
    return qrPrefetchPromise;
  };

  const stopQr = () => {
    clearTimeout(qrTimer);
    qrTimer = 0;
    qrKey = '';
    qrToken = '';
    qrErrorRetry = 0;
  };

  const closeQr = (clearPrefetch) => {
    qrSeq += 1;
    stopQr();
    qrPanel.hidden = true;
    qrBox.replaceChildren();
    qrRefresh.hidden = true;
    if (clearPrefetch) qrPrefetch = null;
  };

  const renderQr = (text) => {
    qrBox.replaceChildren();
    if (!window.QRCode) throw new Error('qr_lib');
    new window.QRCode(qrBox, {
      text,
      width: 168,
      height: 168,
      colorDark: '#101319',
      colorLight: '#ffffff',
      correctLevel: window.QRCode.CorrectLevel.M,
    });
  };

  const pollQr = async () => {
    if (!qrKey || platformModal.hidden) return;
    const key = qrKey;
    try {
      const tokenQuery = qrToken ? '&token=' + encodeURIComponent(qrToken) : '';
      const data = await fetchJson('/api/music/auth/netease/qr-status?key=' + encodeURIComponent(key) + tokenQuery, {
        signal: AbortSignal.timeout(8000),
      });
      if (qrKey !== key) return;
      if (data && data.token) qrToken = data.token;

      if (data.status === 'ok') {
        setPlatformUser(data.user);
        setHint('网易云已登录 · 凭证保存在服务端');
        return;
      }
      if (data.status === 'scanned') {
        qrStatus.textContent = '已扫码，请在手机上点「确认登录」';
      } else if (data.status === 'expired') {
        qrStatus.textContent = '二维码已过期，点下面刷新。';
        qrRefresh.hidden = false;
        qrKey = '';
        return;
      } else if (data.status === 'error') {
        if (!qrErrorRetry) {
          // 网易云偶尔会在 803 后再补一次 cookie，给它一次机会
          qrErrorRetry = 1;
          qrStatus.textContent = data.message === 'no_cookie'
            ? '已扫码，正在同步登录凭证…'
            : '已扫码，正在确认登录…';
          qrTimer = window.setTimeout(pollQr, 900);
          return;
        }
        qrStatus.textContent = data.message === 'no_cookie'
          ? '登录凭证没有同步，请刷新二维码再扫一次。'
          : '登录没有完成，刷新二维码再试。';
        qrRefresh.hidden = false;
        qrKey = '';
        return;
      } else {
        qrStatus.textContent = '等待扫码…';
      }
      const delay = data.status === 'scanned' ? 900 : 1300;
      qrTimer = window.setTimeout(pollQr, delay);
    } catch (e) {
      if (qrKey !== key) return;
      qrTimer = window.setTimeout(pollQr, 1800);
    }
  };

  const startQr = async () => {
    const seq = ++qrSeq;
    stopQr();
    qrErrorRetry = 0;
    qrPanel.hidden = false;
    qrBox.replaceChildren();
    qrStatus.textContent = '正在生成二维码…';
    qrRefresh.hidden = true;

    const libPromise = loadQrLib();
    try {
      let data = qrPrefetch && Date.now() - qrPrefetch.ts < 90000 ? qrPrefetch : null;
      const keyPromise = data
        ? Promise.resolve(data)
        : prefetchQr().then((fresh) => (fresh && Date.now() - fresh.ts < 90000 ? fresh : fetchQrKey()));
      const results = await Promise.all([keyPromise, libPromise]);
      if (seq !== qrSeq) return;
      data = results[0];
      if (!data || !data.key || !data.url) throw new Error('no_key');
      qrPrefetch = null;
      qrKey = data.key;
      qrToken = data.token || '';
      renderQr(data.url);
      qrStatus.textContent = '打开网易云音乐 App，扫一扫登录';
      qrTimer = window.setTimeout(pollQr, 700);
    } catch (e) {
      if (seq !== qrSeq) return;
      qrStatus.textContent = '二维码没有生成，稍后再试。';
      qrRefresh.hidden = false;
    }
  };

  const logoutPlatform = async () => {
    try {
      await fetch('/api/music/auth/logout', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
    } catch (e) { /* 忽略网络错误 */ }
    qrPrefetch = null;
    setPlatformUser(null);
    setHint('已退出网易云 · 服务端凭证已清除');
  };

  const openPlatform = () => {
    platformModal.hidden = false;
    document.body.style.overflow = 'hidden';
    const close = platformModal.querySelector('.platform-close');
    if (close) close.focus();
    loadQrLib().catch(() => {});
    refreshPlatformSession().then(() => {
      if (!platformUser) prefetchQr();
    });
  };

  const closePlatform = () => {
    platformModal.hidden = true;
    document.body.style.overflow = '';
    closeQr(false);
  };

  [platformBtn, $('#platformFoot')].forEach((btn) => {
    if (btn) btn.addEventListener('click', openPlatform);
  });
  neteaseLoginBtn.addEventListener('click', startQr);
  qrRefresh.addEventListener('click', startQr);
  neteaseLogout.addEventListener('click', logoutPlatform);
  platformModal.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closePlatform));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (!eqModal.hidden) {
      closeEq();
    } else if (!platformModal.hidden) {
      closePlatform();
    }
  });

  /* ---------- 初始化 ---------- */
  let savedVolume = 0.8;
  try {
    const raw = parseFloat(localStorage.getItem('bz:music:volume'));
    if (Number.isFinite(raw)) savedVolume = Math.max(0, Math.min(1, raw));
  } catch (e) { /* 隐私模式 */ }
  setVolume(savedVolume, true);

  updateModeUI();
  buildEqUI();
  renderSaved();
  renderQueue();
  if (queue.length) setTrack(0, false);
  paintSeek();
  window.setTimeout(refreshPlatformSession, 1200);
  window.setTimeout(() => { loadQrLib().catch(() => {}); }, 1800);
})();
