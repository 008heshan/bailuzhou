import { parseLyrics, lyricSungRatio } from './lyric-core.js';
import { createEclipseCorona } from './eclipse-corona.js';
import {
  SEARCH_CACHE_TTL,
  readSearchCache,
  writeSearchCache,
  readLyricCache,
  writeLyricCache,
} from './cache.js';
import { createMediaController } from './media-session.js';
import {
  normalizeTrack,
  trackKey,
  fmt,
  thumb,
  audioSrc,
  isVip,
  vipWord,
} from './track-utils.js';

/* ============================================================
   白鹭洲 · 音乐副站
   搜索 / 播放队列 / 我的列表 / 歌词 / 均衡器 / 平台扫码登录
   ============================================================ */
(() => {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const audio = $('#audio');
  const cover = $('#cover');
  const miniCover = $('#miniCover');
  const playerCoverBtn = $('#playerCoverBtn');
  const topNav = $('#topNav');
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
  const mainEl = $('.m-main');
  const scrollHint = $('#scrollHint');
  const panelTitle = $('#panelTitle');
  const panelKicker = $('#panelKicker');
  const panelEmpty = $('#panelEmpty');
  const backBtn = $('#backBtn');
  const sourceChip = $('#sourceChip');
  const searchShell = $('#searchShell');
  const searchForm = $('#searchForm');
  const searchInput = $('#searchInput');
  const searchClear = $('#searchClear');
  const sourcePills = document.querySelectorAll('.source-pill');
  const topCapsule = $('#topCapsule');
  const topTabDiscover = $('#topTabDiscover');
  const topTabMine = $('#topTabMine');
  const sourceDrop = $('#sourceDrop');
  const sourceBtn = $('#sourceBtn');
  const sourceBtnText = $('#sourceBtnText');
  const sourceMenu = $('#sourceMenu');
  const themeDrop = $('#themeDrop');
  const themeBtn = $('#themeBtn');
  const themeBtnText = $('#themeBtnText');
  const themeMenu = $('#themeMenu');
  const themeEclipseOption = $('#themeEclipseOption');
  const themeEclipseLabel = $('#themeEclipseLabel');
  const themeOptions = document.querySelectorAll('.theme-option');
  const eclipseCanvas = $('#eclipseCanvas');
  const sourceOptions = document.querySelectorAll('.source-option');
  const sourceAccountBtn = $('#sourceAccountBtn');
  const sourceAccountName = $('#sourceAccountName');
  const sourceAccountMeta = $('#sourceAccountMeta');
  const sourceAvatar = $('#sourceAvatar');
  const sourceAvatarGlyph = $('#sourceAvatarGlyph');
  const platformModal = $('#platformModal');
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
  const cookieFallback = $('#cookieFallback');
  const cookieInput = $('#cookieInput');
  const cookieLoginBtn = $('#cookieLoginBtn');
  const cookieMsg = $('#cookieMsg');
  const qqLoginBtn = $('#qqLoginBtn');
  const qqSession = $('#qqSession');
  const qqAvatar = $('#qqAvatar');
  const qqName = $('#qqName');
  const qqMeta = $('#qqMeta');
  const qqLogout = $('#qqLogout');
  const qqCookieFallback = $('#qqCookieFallback');
  const qqCookieInput = $('#qqCookieInput');
  const qqCookieBtn = $('#qqCookieBtn');
  const qqCookieMsg = $('#qqCookieMsg');
  const kugouLoginBtn = $('#kugouLoginBtn');
  const kugouSession = $('#kugouSession');
  const kugouAvatar = $('#kugouAvatar');
  const kugouName = $('#kugouName');
  const kugouMeta = $('#kugouMeta');
  const kugouLogout = $('#kugouLogout');
  const kugouCookieFallback = $('#kugouCookieFallback');
  const kugouCookieInput = $('#kugouCookieInput');
  const kugouCookieBtn = $('#kugouCookieBtn');
  const kugouCookieMsg = $('#kugouCookieMsg');
  const kugouQrPanel = $('#kugouQrPanel');
  const kugouQrImg = $('#kugouQrImg');
  const kugouQrStatus = $('#kugouQrStatus');
  const kugouQrRefresh = $('#kugouQrRefresh');
  const qqQrPanel = $('#qqQrPanel');
  const qqQrImg = $('#qqQrImg');
  const qqQrStatus = $('#qqQrStatus');
  const qqQrRefresh = $('#qqQrRefresh');
  const tabQueue = $('#tabQueue');
  const tabDiscover = $('#tabDiscover');
  const tabMine = $('#tabMine');
  const tabLyrics = $('#tabLyrics');
  const queueMeta = $('#queueMeta');
  const queueBtn = $('#queueBtn');
  const panelBack = $('#panelBack');
  const panelTopline = $('#panelTopline');
  const discoverPanel = $('#discoverPanel');
  const discoverSource = $('#discoverSource');
  const discoverRefresh = $('#discoverRefresh');
  const discoverEmpty = $('#discoverEmpty');
  const discoverScroll = $('#discoverScroll');
  const dailySection = $('#dailySection');
  const dailyGrid = $('#dailyGrid');
  const playlistSection = $('#playlistSection');
  const playlistGrid = $('#playlistGrid');
  const chartSection = $('#chartSection');
  const chartGrid = $('#chartGrid');
  const myPanel = $('#myPanel');
  const myAvatar = $('#myAvatar');
  const myAvatarGlyph = $('#myAvatarGlyph');
  const myName = $('#myName');
  const myMeta = $('#myMeta');
  const mySegBtns = document.querySelectorAll('.my-seg-btn');
  const myScroll = $('#myScroll');
  const myLocalView = $('#myLocalView');
  const myPlaylistView = $('#myPlaylistView');
  const myAlbumView = $('#myAlbumView');
  const myPlaylistGrid = $('#myPlaylistGrid');
  const myCollectedView = $('#myCollectedView');
  const myCollectedGrid = $('#myCollectedGrid');
  const myCollectedState = $('#myCollectedState');
  const myLocalLink = $('#myLocalLink');
  const myLocalLinkCount = $('#myLocalLinkCount');
  const myAlbumGrid = $('#myAlbumGrid');
  const myPlaylistState = $('#myPlaylistState');
  const myAlbumState = $('#myAlbumState');
  const playlistList = $('#playlistList');
  const savedCount = $('#savedCount');
  const savedEmpty = $('#savedEmpty');
  const playAllBtn = $('#playAllBtn');
  const detailPanel = $('#detailPanel');
  const detailBack = $('#detailBack');
  const detailCover = $('#detailCover');
  const detailKicker = $('#detailKicker');
  const detailName = $('#detailName');
  const detailMeta = $('#detailMeta');
  const detailBrief = $('#detailBrief');
  const detailPlay = $('#detailPlay');
  const detailSongsSection = $('#detailSongsSection');
  const detailSongsTitle = $('#detailSongsTitle');
  const detailSongsCount = $('#detailSongsCount');
  const detailTrackList = $('#detailTrackList');
  const detailSongsEmpty = $('#detailSongsEmpty');
  const detailAlbumsSection = $('#detailAlbumsSection');
  const detailAlbumGrid = $('#detailAlbumGrid');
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
  const shareBtn = $('#shareBtn');
  const eqModal = $('#eqModal');
  const eqCard = eqModal.querySelector('.eq-card');
  const eqEnabledInput = $('#eqEnabled');
  const eqPresetBtn = $('#eqPresetBtn');
  const eqPresetLabel = $('#eqPresetLabel');
  const eqPresetMenu = $('#eqPresetMenu');
  const eqSave = $('#eqSave');
  const eqBands = $('#eqBands');
  const eqReset = $('#eqReset');
  const eqBassInput = $('#eqBass');
  const eqTrebleInput = $('#eqTreble');
  const eqNote = $('#eqNote');
  const musicToast = $('#musicToast');
  const musicToastText = $('#musicToastText');
  const musicToastLink = $('#musicToastLink');

  const SOURCE_LABELS = { netease: '网易云', qq: 'QQ 音乐', kugou: '酷狗音乐' };
  const SOURCE_FULL = { netease: '网易云音乐', qq: 'QQ 音乐', kugou: '酷狗音乐' };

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

  let queue = [];
  let current = null;
  let currentIndex = 0;
  let lastVolume = 0.8;
  let searchSource = 'netease';
  let searchSeq = 0;
  let searchTimer = 0;
  let searchAbort = null;
  let queueTitle = '播放队列';
  let queueChip = '网易云';
  let queueIsSearch = false;
  let queueBackTo = '';
  let lastView = 'discover';
  let lastTabView = 'discover';
  let detailKind = '';
  let detailBackTo = 'discover';
  let detailSource = 'netease';
  let detailTitle = '';
  let detailChip = '';
  const THEME_KEY = 'bz:music:theme';
  const ECLIPSE_KEY = 'bz:music:eclipse';
  const ECLIPSE_TRACK_ID = '2674852803';
  const ECLIPSE_TEXT = '在起飞前降落，于出发前抵达。';
  let themeMode = 'default';
  let eclipseUnlocked = false;
  let detailQueue = [];
  let detailAlbums = [];
  let detailCoverSrc = '';
  let detailMetaText = '';
  let detailBriefText = '';
  let detailSongsLabel = '曲目';
  let detailSeq = 0;
  const detailStack = [];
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
  let qqUser = null;
  let kugouUser = null;
  let qrKey = '';
  let qrTimer = 0;
  let qrSeq = 0;
  let qrErrorRetry = 0;
  let qrNetFails = 0;
  let qrLibPromise = null;
  let qrPrefetch = null;
  let qrPrefetchPromise = null;
  let qrToken = '';

  let discoverSeq = 0;
  let discoverCache = {};
  const discoverCacheKey = (source) => 'bz:music:discover:' + source;
  try {
    ['netease', 'qq', 'kugou'].forEach((source) => {
      const raw = JSON.parse(localStorage.getItem(discoverCacheKey(source)) || 'null');
      if (raw && raw.data && Date.now() - Number(raw.t || 0) < 30 * 60 * 1000) {
        discoverCache[source] = raw.data;
      }
    });
  } catch (e) { /* 隐私模式 */ }

  let kgQrKey = '';
  let kgQrTimer = 0;
  let kgQrSeq = 0;
  let qqQrOn = false;
  let qqQrSeq = 0;

  let lyricLines = [];
  let lyricIndex = -1;
  let lyricsRAF = 0;
  let lyricTrackId = null;
  let lyricAbort = null;
  const lyricCache = new Map();

  let audioCtx = null;
  let analyser = null;
  let sourceNode = null;
  let freqData = null;
  let spectrumRAF = 0;
  const SPECTRUM_BARS = 128;
  const spectrumBars = [];
  const spectrumLevels = new Array(SPECTRUM_BARS).fill(0);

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

  const loadSource = (track) => {
    // 切歌会触发一次 pause，别让它把“正在播放/需要登录”的提示覆盖掉
    quietPauseUntil = Date.now() + 600;
    audio.src = audioSrc(track);
    audio.load();
  };

  // 登录账号本身有会员权益时，后端会拿到完整音源，不再按试听片段提示
  const vipEntitled = (track) => {
    if (!track) return false;
    if (track.source === 'qq') return !!qqUser;
    if (track.source === 'kugou') return !!kugouUser;
    return !!(platformUser && Number(platformUser.vipType) > 0);
  };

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

  // 兼容旧内核：部分手机浏览器没有 AbortSignal.timeout，登录请求不能因此直接失败
  const timeoutSignal = (ms) => {
    if (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function') {
      try { return AbortSignal.timeout(ms); } catch (e) { /* 继续降级 */ }
    }
    try {
      const ctrl = new AbortController();
      window.setTimeout(() => { try { ctrl.abort(); } catch (e) { /* 已结束 */ } }, ms);
      return ctrl.signal;
    } catch (e) {
      return undefined;
    }
  };

  const scrollPanelIntoView = (el) => {
    if (!el || el.hidden) return;
    try {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    } catch (e) { /* 老浏览器忽略 */ }
  };

  /* ---------- 轻提示 ---------- */
  let toastTimer = 0;
  const showToast = (text, href) => {
    if (!musicToast) return;
    musicToastText.textContent = text;
    if (musicToastLink) {
      if (href) {
        musicToastLink.href = href;
        musicToastLink.hidden = false;
      } else {
        musicToastLink.hidden = true;
      }
    }
    musicToast.hidden = false;
    musicToast.style.animation = 'none';
    void musicToast.offsetWidth;
    musicToast.style.animation = '';
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => { musicToast.hidden = true; }, 6500);
  };
  const hideToast = () => {
    clearTimeout(toastTimer);
    if (musicToast) musicToast.hidden = true;
  };

  /* ---------- 前端错误上报（落到服务端日志） ---------- */
  const reportClientError = (message, stack) => {
    try {
      const payload = JSON.stringify({
        message: String(message || '').slice(0, 500),
        stack: String(stack || '').slice(0, 2000),
        url: location.href,
      });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/music/log', new Blob([payload], { type: 'application/json' }));
        return;
      }
      fetch('/api/music/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      }).catch(() => {});
    } catch (e) {
      /* 静默，避免错误上报本身制造错误 */
    }
  };
  window.addEventListener('error', (e) => {
    if (!e || !e.message) return;
    reportClientError(e.message, e.error && e.error.stack);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const reason = e && e.reason;
    reportClientError(
      'unhandledrejection: ' + String((reason && reason.message) || reason || 'unknown'),
      reason && reason.stack
    );
  });

  /* ---------- 播放状态 ---------- */
  const syncPlaying = () => {
    const playing = !audio.paused && !audio.ended;
    document.body.classList.toggle('is-playing', playing);
    playBtn.setAttribute('aria-label', playing ? '暂停' : '播放');
    if (playing) {
      const label = current ? (SOURCE_LABELS[current.source] || '音乐') : '音乐';
      if (isVip(current)) {
        if (vipEntitled(current)) setHint('正在播放 · ' + label + ' 完整版');
        else if (current && current.source === 'netease') {
          setHint('正在播放 ' + vipWord(current) + ' 试听片段 · 完整播放待平台授权');
        } else {
          setHint('正在播放 · ' + label);
        }
      } else {
        setHint('正在播放 · 来自 ' + label);
      }
    }
  };

  const syncActive = () => {
    const key = current ? trackKey(current) : '';
    [list, playlistList, detailTrackList].forEach((box) => {
      if (!box) return;
      box.querySelectorAll('.track-row').forEach((row) => {
        row.classList.toggle('is-active', row.dataset.key === key);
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
    const next = src || FALLBACK_COVER;
    cover.src = next;
    if (miniCover) miniCover.src = next;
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
    artistEl.classList.add('is-link');
    artistEl.title = '查看艺人';
    updateMediaSession(track);
    const vip = isVip(track);
    const entitled = vipEntitled(track);
    const sourceLabel = SOURCE_LABELS[track.source] || '音乐';
    const vipLabel = track.source === 'netease' ? vipWord(track) + '试听片段' : vipWord(track);
    sourceEl.textContent = vip
      ? sourceLabel + ' · ' + (entitled ? '完整版' : vipLabel)
      : sourceLabel + ' · ' + (track.album || '公开曲库');
    syncEclipseScene(track, !!autoplay);
    setCover(track.cover || FALLBACK_COVER);
    curEl.textContent = '00:00';
    durEl.textContent = fmt(track.duration);
    seekFill.style.width = '0%';
    seekBar.setAttribute('aria-valuenow', '0');
    document.body.classList.remove('is-playing');
    hideToast();
    stopSpectrum();
    loadSource(track);
    loadLyrics(track);
    syncActive();
    if (!lyricsPanel.hidden) panelTitle.textContent = '歌词 · ' + track.title;

    if (vip) {
      if (entitled) {
        setHint(sourceLabel + ' · 完整播放');
      } else if (track.source === 'netease') {
        setHint(platformUser
          ? vipWord(track) + '试听片段 · 已登录，完整播放待平台授权'
          : vipWord(track) + '试听片段 · 完整播放需平台授权', !platformUser);
      } else {
        setHint('登录 ' + sourceLabel + ' 会员账号后可完整播放', true);
      }
    } else {
      setHint('轻触播放 · 来自 ' + sourceLabel);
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
      if (current && current.source !== 'netease') {
        setHint((SOURCE_LABELS[current.source] || '平台') + ' 播放失败，登录会员账号或换一首试试', true);
      } else if (isVip(current)) {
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
    let index = current ? queue.findIndex((t) => trackKey(t) === trackKey(current)) : -1;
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

  /* ---------- 系统媒体控制与分享 ---------- */
  const mediaController = createMediaController({
    audio,
    getCurrent: () => current,
    actions: {
      play: () => playAudio(),
      pause: () => audio.pause(),
      prev: () => step(-1),
      next: () => step(1),
    },
    showToast,
  });
  const updateMediaSession = (track) => mediaController.updateTrack(track);
  const syncMediaSessionState = () => mediaController.syncState();
  const setupMediaSession = () => mediaController.setup();
  if (shareBtn) shareBtn.addEventListener('click', () => mediaController.share());

  /* ---------- 列表渲染 ---------- */
  const isSaved = (track) => savedTracks.some((t) => trackKey(t) === trackKey(track));

  const setActState = (act, track, savedView) => {
    const saved = isSaved(track);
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
    row.dataset.key = trackKey(track);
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
    name.className = 'track-title';
    const nameText = document.createElement('span');
    nameText.className = 'track-title-text';
    nameText.textContent = track.title;
    name.appendChild(nameText);
    if (isVip(track)) {
      const badge = document.createElement('em');
      badge.className = 'track-fee';
      badge.textContent = vipWord(track);
      badge.title = vipWord(track) + '曲目 · 按登录账号的平台权益播放';
      name.appendChild(badge);
    }
    const meta = document.createElement('small');
    const artistList = (Array.isArray(track.artists) && track.artists.length)
      ? track.artists
      : String(track.artist || '未知艺术家').split(' / ').map((name, index) => ({
        name,
        id: index === 0 ? String(track.artistId || '') : '',
      }));
    artistList.forEach((artist, index) => {
      if (index > 0) meta.appendChild(document.createTextNode(' / '));
      const artistLink = document.createElement('button');
      artistLink.type = 'button';
      artistLink.className = 'inline-link';
      artistLink.textContent = artist.name;
      artistLink.title = '查看艺人';
      artistLink.addEventListener('click', (e) => {
        e.stopPropagation();
        openArtistPage({ source: track.source, artistId: artist.id, name: artist.name });
      });
      artistLink.addEventListener('keydown', (e) => e.stopPropagation());
      meta.appendChild(artistLink);
    });
    if (track.artist) meta.title = String(track.artist);
    if (track.album) {
      meta.appendChild(document.createTextNode(' · '));
      if (track.albumId) {
        const albumLink = document.createElement('button');
        albumLink.type = 'button';
        albumLink.className = 'inline-link';
        albumLink.textContent = track.album;
        albumLink.title = '查看专辑';
        albumLink.addEventListener('click', (e) => {
          e.stopPropagation();
          openAlbumPage({
            source: track.source,
            albumId: track.albumId,
            title: track.album,
            artist: track.artist,
            cover: track.cover,
          });
        });
        albumLink.addEventListener('keydown', (e) => e.stopPropagation());
        meta.appendChild(albumLink);
      } else {
        meta.appendChild(document.createTextNode(track.album));
      }
    }
    text.append(name, meta);

    const endGroup = document.createElement('span');
    endGroup.className = 'track-end';

    const end = document.createElement('span');
    end.className = 'track-dur';
    end.textContent = fmt(track.duration);

    const bars = document.createElement('span');
    bars.className = 'track-bars';
    bars.setAttribute('aria-hidden', 'true');
    bars.innerHTML = '<i></i><i></i><i></i>';

    const act = document.createElement('button');
    act.type = 'button';
    act.className = 'track-act';
    act.dataset.saveKey = trackKey(track);
    setActState(act, track, savedView);

    endGroup.append(act, end, bars);
    row.append(num, art, text, endGroup);

    const activate = () => {
      const account = track.source === 'qq' ? qqUser : (track.source === 'kugou' ? kugouUser : platformUser);
      if (isVip(track) && !account) {
        setHint('登录 ' + (SOURCE_LABELS[track.source] || '平台') + ' 账号后可播放', true);
        openPlatform();
        return;
      }
      if (opts && typeof opts.onPlay === 'function') {
        opts.onPlay(index);
        return;
      }
      if (savedView) {
        playSaved(index);
      } else if (current && trackKey(current) === trackKey(track)) {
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
    if (queueMeta) queueMeta.textContent = queueTitle + ' · ' + queue.length + ' 首';
    panelEmpty.hidden = list.hidden || queue.length > 0;
    if (!queue.length) {
      panelEmpty.querySelector('p').textContent = queueIsSearch
        ? '没有找到相关曲目，换个关键词试试。'
        : '播放队列还是空的，从发现页挑一首。';
    }
    syncActive();
  };

  const refreshSaveButtons = () => {
    document.querySelectorAll('.track-act[data-save-key]').forEach((act) => {
      const key = act.dataset.saveKey;
      const inSaved = !!act.closest('#playlistList');
      const saved = savedTracks.some((t) => trackKey(t) === key);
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
    if (myLocalLinkCount) myLocalLinkCount.textContent = String(savedTracks.length);
    playAllBtn.disabled = !savedTracks.length;
    savedEmpty.hidden = savedTracks.length > 0;
    playlistList.hidden = !savedTracks.length;
    refreshSaveButtons();
    syncActive();
  };

  function toggleSaved(track) {
    const key = trackKey(track);
    const idx = savedTracks.findIndex((t) => trackKey(t) === key);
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
    const key = trackKey(track);
    savedTracks = savedTracks.filter((t) => trackKey(t) !== key);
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
    queueBackTo = 'mine';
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
    queueBackTo = 'mine';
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

  const resetToDiscover = () => {
    searchSeq += 1;
    if (searchAbort) searchAbort.abort();
    searchShell.classList.remove('is-loading');
    searchClear.hidden = !searchInput.value;
    switchPanelTab('discover');
  };

  const renderSearchResults = (songs, q, upstream, source) => {
    queue = songs.map((s) => normalizeTrack({
      source: s.source || source,
      id: s.id,
      mediaId: s.mediaId,
      albumId: s.albumId,
      artistId: s.artistId,
      artists: s.artists,
      title: s.title || s.name,
      artist: s.artist,
      album: s.album,
      duration: s.duration,
      fee: s.fee,
      cover: s.cover,
    })).filter(Boolean);
    queueChip = (SOURCE_LABELS[source] || '音乐') + ' · 搜索';
    queueIsSearch = true;
    queueBackTo = '';
    shuffleHistory = [];
    const label = q.length > 12 ? '搜索 · ' + q.slice(0, 12) + '…' : '搜索 · ' + q;
    setPanelTitle(label);
    if (!list.hidden) sourceChip.innerHTML = '<i aria-hidden="true"></i>' + queueChip;
    backBtn.hidden = list.hidden ? true : false;
    renderQueue();
    if (!queue.length) {
      panelEmpty.hidden = false;
      panelEmpty.querySelector('p').textContent = upstream === 'error'
        ? (SOURCE_LABELS[source] || '平台') + '暂时没有响应，稍后再试。'
        : '没有找到「' + q + '」，换个关键词试试。';
    }
  };

  const runSearch = async () => {
    const q = searchInput.value.trim();
    if (!q) {
      resetToDiscover();
      return;
    }
    if (searchAbort) searchAbort.abort();
    searchAbort = new AbortController();
    const source = searchSource;
    const sourceLabel = SOURCE_LABELS[source] || '音乐';
    const seq = ++searchSeq;
    queueIsSearch = true;
    queueChip = sourceLabel + ' · 搜索';
    switchPanelTab('queue');
    panelTitle.textContent = '正在搜索…';
    sourceChip.innerHTML = '<i aria-hidden="true"></i>' + queueChip;
    backBtn.hidden = false;

    const cached = readSearchCache(source, q);
    if (cached) {
      // 上次搜过：先把结果亮出来，网络请求放在后面悄悄刷新
      searchShell.classList.remove('is-loading');
      list.removeAttribute('aria-busy');
      renderSearchResults(cached.songs, q, 'ok', source);
      setHint(Date.now() - cached.t < SEARCH_CACHE_TTL ? '已载入上次结果 · 正在同步最新曲目' : '正在更新曲目…');
    } else {
      searchShell.classList.add('is-loading');
      renderSearchLoading();
      list.setAttribute('aria-busy', 'true');
    }

    try {
      const res = await fetch('/api/music/search?source=' + encodeURIComponent(source) + '&q=' + encodeURIComponent(q), {
        signal: searchAbort.signal,
        headers: { Accept: 'application/json' },
      });
      const data = await res.json().catch(() => ({}));
      if (seq !== searchSeq) return;
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const songs = Array.isArray(data.songs) ? data.songs : [];
      if (songs.length) writeSearchCache(source, q, songs);
      renderSearchResults(songs, q, data.upstream, source);
      if (songs.length) {
        const vipCount = songs.filter(isVip).length;
        if (vipCount === songs.length) {
          setHint('找到 ' + songs.length + ' 首 VIP 曲目 · 登录会员账号可完整播放', true);
        } else if (vipCount > 0) {
          setHint('找到 ' + songs.length + ' 首曲目 · 会员曲目按账号权益播放');
        } else {
          setHint('找到 ' + songs.length + ' 首曲目，轻触列表试听');
        }
      } else {
        setHint(data.upstream === 'error' ? sourceLabel + '那边没有响应，稍后再试' : '没有找到「' + q + '」', true);
      }
    } catch (err) {
      if (err.name === 'AbortError' || seq !== searchSeq) return;
      if (cached) {
        setHint('网络开小差了 · 先显示上次的搜索结果', true);
        return;
      }
      queue = [];
      setPanelTitle('搜索失败');
      renderQueue();
      panelEmpty.hidden = false;
      panelEmpty.querySelector('p').textContent = sourceLabel + '那边没有响应，稍后再试。';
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

  const setSearchSource = (source) => {
    if (!SOURCE_LABELS[source] || source === searchSource) return;
    if (source === 'qq' && !qqUser) {
      setHint('请先登录 QQ 音乐', true);
      return;
    }
    if (source === 'kugou' && !kugouUser) {
      setHint('请先登录酷狗音乐', true);
      return;
    }
    searchSource = source;
    sourcePills.forEach((btn) => {
      const on = btn.dataset.source === source;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    if (sourceBtnText) sourceBtnText.textContent = '音源 · ' + (SOURCE_FULL[source] || SOURCE_LABELS[source]);
    sourceOptions.forEach((btn) => {
      const on = btn.dataset.source === source;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    searchInput.placeholder = source === 'qq' ? '搜索 QQ 音乐' : (source === 'kugou' ? '搜索酷狗音乐' : '搜索网易云曲库');
    setHint('音源已切换到 ' + SOURCE_LABELS[source]);
    if (searchAbort) searchAbort.abort();
    if (!discoverPanel.hidden) {
      sourceChip.innerHTML = '<i aria-hidden="true"></i>' + (SOURCE_LABELS[source] || '音乐');
      renderDiscover(source);
    }
    if (!myPanel.hidden) {
      sourceChip.innerHTML = '<i aria-hidden="true"></i>' + SOURCE_LABELS[source] + ' · 我的';
      resetMineLibrary(false);
    } else {
      librarySeq += 1;
      library = { source, playlists: [], albums: [] };
      libraryState = activeUser() ? 'idle' : 'need-login';
      paintMineAccount();
    }
  };

  sourcePills.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!btn.disabled) setSearchSource(btn.dataset.source);
    });
  });

  const paintSourceOptions = () => {
    sourceOptions.forEach((btn) => {
      const src = btn.dataset.source;
      const locked = src === 'qq' ? !qqUser : (src === 'kugou' ? !kugouUser : false);
      btn.disabled = locked;
      btn.classList.toggle('is-locked', locked);
    });
    if ((searchSource === 'qq' && !qqUser) || (searchSource === 'kugou' && !kugouUser)) {
      setSearchSource('netease');
    }
  };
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
      resetToDiscover();
      return;
    }
    searchTimer = window.setTimeout(runSearch, 420);
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchClear.hidden = true;
    if (searchAbort) searchAbort.abort();
    resetToDiscover();
    searchInput.focus();
  });

  /* ---------- 顶部胶囊：搜索展开 ---------- */
  const openSearch = () => {
    searchShell.classList.add('is-open');
    window.setTimeout(() => searchInput.focus({ preventScroll: true }), 80);
  };
  searchShell.addEventListener('click', (e) => {
    if (searchShell.classList.contains('is-open')) return;
    e.preventDefault();
    openSearch();
  });
  searchInput.addEventListener('focus', () => searchShell.classList.add('is-open'));
  document.addEventListener('pointerdown', (e) => {
    if (!searchShell.classList.contains('is-open')) return;
    if (searchShell.contains(e.target)) return;
    if (searchInput.value.trim()) return;
    searchShell.classList.remove('is-open');
  });

  /* ---------- 顶部胶囊：音源折叠菜单 ---------- */
  const closeSourceMenu = () => {
    if (!sourceMenu || sourceMenu.hidden) return;
    sourceMenu.hidden = true;
    sourceDrop.classList.remove('is-open');
    sourceBtn.setAttribute('aria-expanded', 'false');
  };
  if (sourceBtn) {
    sourceBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      const open = sourceMenu.hidden;
      sourceMenu.hidden = !open;
      sourceDrop.classList.toggle('is-open', open);
      sourceBtn.setAttribute('aria-expanded', String(open));
    });
  }
  sourceOptions.forEach((btn) => {
    btn.addEventListener('click', () => {
      setSearchSource(btn.dataset.source);
      closeSourceMenu();
    });
  });
  if (sourceAccountBtn) {
    sourceAccountBtn.addEventListener('click', () => {
      closeSourceMenu();
      openPlatform();
    });
  }
  document.addEventListener('pointerdown', (e) => {
    if (!sourceDrop || sourceMenu.hidden) return;
    if (!sourceDrop.contains(e.target)) closeSourceMenu();
  });

  /* ---------- 主题下拉与「日食」彩蛋 ---------- */
  const isEclipseTrack = (track) => !!track && (
    (track.source === 'netease' && String(track.id) === ECLIPSE_TRACK_ID)
    || (/slow\s*motion/i.test(String(track.title || '')) && /castle/i.test(String(track.artist || '')))
  );

  /* Canvas 日冕：独立模块 */
  const eclipseCorona = createEclipseCorona(eclipseCanvas);
  const startEclipseCanvas = () => {
    if (eclipseCorona) eclipseCorona.start();
  };

  const paintThemeMenu = () => {
    if (!themeEclipseOption || !themeEclipseLabel) return;
    themeEclipseLabel.textContent = eclipseUnlocked ? '日食' : '？？';
    themeEclipseOption.classList.toggle('is-locked', !eclipseUnlocked);
    themeEclipseOption.classList.toggle('is-unlocked', eclipseUnlocked);
    themeEclipseOption.disabled = !eclipseUnlocked;
    themeEclipseOption.setAttribute('aria-disabled', String(!eclipseUnlocked));
    themeEclipseOption.title = eclipseUnlocked ? '日食主题' : '尚未解锁';
  };

  const applyTheme = (next, persist) => {
    themeMode = next === 'eclipse' && eclipseUnlocked ? 'eclipse' : 'default';
    document.body.classList.toggle('theme-eclipse', themeMode === 'eclipse');
    startEclipseCanvas();
    themeOptions.forEach((btn) => {
      const on = btn.dataset.theme === themeMode;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    if (themeBtnText) themeBtnText.textContent = themeMode === 'eclipse' ? '主题 · 日食' : '主题';
    if (persist) {
      try { localStorage.setItem(THEME_KEY, themeMode); } catch (e) { /* 隐私模式 */ }
    }
  };

  const unlockEclipse = () => {
    if (eclipseUnlocked) return;
    eclipseUnlocked = true;
    try { localStorage.setItem(ECLIPSE_KEY, '1'); } catch (e) { /* 隐私模式 */ }
    paintThemeMenu();
    showToast('彩蛋解锁 · 主题「日食」已点亮');
  };

  const syncEclipseScene = (track, live) => {
    if (!isEclipseTrack(track)) {
      document.body.classList.remove('is-eclipse');
      sourceEl.removeAttribute('title');
      startEclipseCanvas();
      return false;
    }
    if (!live) return false;
    document.body.classList.add('is-eclipse');
    sourceEl.textContent = ECLIPSE_TEXT;
    sourceEl.title = 'SLOW MOTION (CASTLE. Remix)';
    startEclipseCanvas();
    unlockEclipse();
    return true;
  };

  const closeThemeMenu = () => {
    if (!themeMenu || themeMenu.hidden) return;
    themeMenu.hidden = true;
    themeDrop.classList.remove('is-open');
    themeBtn.setAttribute('aria-expanded', 'false');
  };
  if (themeBtn) {
    themeBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      closeSourceMenu();
      const open = themeMenu.hidden;
      themeMenu.hidden = !open;
      themeDrop.classList.toggle('is-open', open);
      themeBtn.setAttribute('aria-expanded', String(open));
    });
  }
  themeOptions.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.theme === 'eclipse' && !eclipseUnlocked) return;
      applyTheme(btn.dataset.theme, true);
      closeThemeMenu();
    });
  });
  document.addEventListener('pointerdown', (e) => {
    if (!themeDrop || themeMenu.hidden) return;
    if (!themeDrop.contains(e.target)) closeThemeMenu();
  });

  /* 菜单键盘导航：方向键/Home/End 切换，Esc 关闭并回到触发按钮 */
  const bindMenuKeys = (trigger, menu, selector, close) => {
    if (!trigger || !menu) return;
    const items = () => Array.from(menu.querySelectorAll(selector))
      .filter((el) => !el.disabled && el.offsetParent !== null);
    trigger.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown') return;
      e.preventDefault();
      if (menu.hidden) trigger.click();
      const list = items();
      if (list.length) list[0].focus();
    });
    menu.addEventListener('keydown', (e) => {
      const list = items();
      if (!list.length) return;
      const index = list.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const next = (index + (e.key === 'ArrowDown' ? 1 : -1) + list.length) % list.length;
        list[next].focus();
      } else if (e.key === 'Home' || e.key === 'End') {
        e.preventDefault();
        list[e.key === 'Home' ? 0 : list.length - 1].focus();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        close();
        trigger.focus();
      } else if (e.key === 'Tab') {
        close();
      }
    });
  };
  bindMenuKeys(sourceBtn, sourceMenu, '.source-option, .source-account', closeSourceMenu);
  bindMenuKeys(themeBtn, themeMenu, '.theme-option', closeThemeMenu);

  backBtn.addEventListener('click', () => {
    if (!detailPanel.hidden) {
      leaveDetail();
      return;
    }
    if (searchAbort) searchAbort.abort();
    if (queueBackTo) {
      const target = queueBackTo;
      queueBackTo = '';
      switchPanelTab(target);
      return;
    }
    searchInput.value = '';
    searchClear.hidden = true;
    resetToDiscover();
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
  if (playerCoverBtn) playerCoverBtn.addEventListener('click', togglePlay);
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
      syncMediaSessionState();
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
      syncMediaSessionState();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      audio.currentTime = e.key === 'Home' ? 0 : duration;
      paintSeek();
      paintLyrics(audio.currentTime * 1000, true);
      syncMediaSessionState();
    }
  });

  audio.addEventListener('play', () => {
    syncPlaying();
    startSpectrum();
    startLyricsTicker();
    syncEclipseScene(current, true);
    syncMediaSessionState();
  });
  audio.addEventListener('playing', () => {
    sourceRetried = false;
    syncPlaying();
    startSpectrum();
    startLyricsTicker();
    syncMediaSessionState();
  });
  audio.addEventListener('pause', () => {
    syncPlaying();
    stopSpectrum();
    syncMediaSessionState();
    if (Date.now() < quietPauseUntil) return;
    setHint('已暂停 · 轻触唱片继续');
  });
  audio.addEventListener('timeupdate', () => {
    paintSeek();
    if (!seeking) paintLyrics(audio.currentTime * 1000);
  });
  audio.addEventListener('loadedmetadata', () => {
    paintSeek();
    syncMediaSessionState();
  });
  audio.addEventListener('ended', () => {
    // 网易云非会员账号播放 VIP 曲目时只有试听片段：播完停在原地
    if (isVip(current) && !vipEntitled(current)) {
      stopSpectrum();
      document.body.classList.remove('is-playing');
      paintSeek();
      setHint(vipWord(current) + '试听结束 · 完整播放待平台授权', true);
      showToast(
        vipWord(current) + '试听片段已结束',
        'https://music.163.com/#/search/m/?s=' + encodeURIComponent((current.title || '') + ' ' + (current.artist || ''))
      );
      return;
    }
    const idx = current ? queue.findIndex((t) => trackKey(t) === trackKey(current)) : currentIndex;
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
      loadSource(current);
      playAudio();
      return;
    }
    if (current && current.source !== 'netease') {
      setHint((SOURCE_LABELS[current.source] || '平台') + ' 没有返回可用音源，登录会员账号或换一首试试', true);
    } else if (isVip(current)) {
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
  if (miniCover) {
    miniCover.addEventListener('error', () => {
      if (miniCover.src !== FALLBACK_COVER) miniCover.src = FALLBACK_COVER;
    });
  }

  /* ---------- 真实频谱 / 均衡器音频链 ---------- */
  for (let i = 0; i < SPECTRUM_BARS; i += 1) {
    const bar = document.createElement('i');
    bar.style.opacity = '0.4';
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
      analyser.smoothingTimeConstant = 0.22;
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
      // 低电平也给出更高的响应，起音更冲一点
      const target = Math.min(1, Math.pow(v, 0.82) * 1.28);
      const currentLevel = spectrumLevels[i] || 0;
      // 起音直接顶上去，回落稍慢，避免软绵绵的滞后
      const next = target >= currentLevel ? target : currentLevel * 0.58;
      spectrumLevels[i] = next;
      spectrumBars[i].style.transform = 'scaleY(' + Math.max(0.04, next).toFixed(3) + ')';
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
        bar.style.removeProperty('transform');
        bar.style.opacity = '0.4';
      });
    }
  };

  document.addEventListener('visibilitychange', () => {
    document.body.classList.toggle('is-hidden', document.hidden);
    if (!document.hidden && !audio.paused) startSpectrum();
  });

  /* ---------- 歌词 ---------- */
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
      const text = document.createElement('span');
      text.className = 'lyric-text';
      text.textContent = line.text;
      p.appendChild(text);
      if (Array.isArray(line.words) && line.words.length) p.classList.add('is-karaoke');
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
    startLyricsTicker();
  };

  const loadLyrics = async (track) => {
    const key = trackKey(track);
    lyricTrackId = key;
    lyricIndex = -1;
    lyricLines = [];
    lyricsLines.replaceChildren();
    lyricsScroll.hidden = true;
    lyricsEmpty.hidden = false;
    lyricsEmpty.textContent = '正在加载歌词…';
    nowLyric.textContent = '歌词加载中…';
    nowLyric.classList.remove('has-line');

    if (lyricAbort) lyricAbort.abort();
    if (lyricCache.has(key)) {
      applyLyrics(lyricCache.get(key));
      return;
    }
    const stored = readLyricCache(key);
    if (stored) {
      lyricCache.set(key, stored);
      applyLyrics(stored);
      return;
    }

    lyricAbort = new AbortController();
    try {
      const res = await fetch('/api/music/lyric?source=' + encodeURIComponent(track.source) + '&id=' + encodeURIComponent(track.id)
        + '&duration=' + encodeURIComponent(String(track.duration || 0)), {
        signal: lyricAbort.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (lyricTrackId !== key) return;
      const parsed = parseLyrics(data.lrc, data.tlyric, data.words);
      lyricCache.set(key, parsed);
      if (parsed.length) writeLyricCache(key, parsed);
      applyLyrics(parsed);
    } catch (err) {
      if (err.name === 'AbortError' || lyricTrackId !== key) return;
      lyricCache.set(key, []);
      applyLyrics([]);
      lyricsEmpty.textContent = '歌词暂时没有接通。';
    }
  };

  const updateLyricProgress = (node, line, ms) => {
    if (!node || !line || !Array.isArray(line.words) || !line.words.length) return;
    node.style.setProperty('--lp', (lyricSungRatio(line, ms) * 100).toFixed(2) + '%');
  };

  const tickLyrics = () => {
    lyricsRAF = 0;
    if (audio.paused || lyricsPanel.hidden || !lyricLines.length) return;
    paintLyrics(audio.currentTime * 1000);
    lyricsRAF = window.requestAnimationFrame(tickLyrics);
  };

  const startLyricsTicker = () => {
    if (lyricsRAF) return;
    if (audio.paused || lyricsPanel.hidden || !lyricLines.length) return;
    lyricsRAF = window.requestAnimationFrame(tickLyrics);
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
    const nodes = lyricsLines.children;
    if (!force && idx === lyricIndex) {
      if (idx >= 0 && nodes[idx]) updateLyricProgress(nodes[idx], lyricLines[idx], ms);
      return;
    }

    const prev = lyricsLines.querySelector('.lyric-line.is-current');
    if (prev) prev.classList.remove('is-current');
    lyricIndex = idx;

    for (let i = 0; i < nodes.length; i += 1) {
      nodes[i].classList.toggle('is-near', Math.abs(i - idx) === 1);
    }

    if (idx >= 0 && nodes[idx]) {
      nodes[idx].classList.add('is-current');
      updateLyricProgress(nodes[idx], lyricLines[idx], ms);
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

  /* ---------- 发现 ---------- */
  const playlistCache = new Map();
  let discoverLoading = 0;

  const countText = (value) => {
    const n = Number(value) || 0;
    if (n >= 100000000) return (n / 100000000).toFixed(1) + ' 亿';
    if (n >= 10000) return (n / 10000).toFixed(1) + ' 万';
    return String(n);
  };

  /* 横向卡片不再手滑，改成网易云式左右箭头翻页 */
  const updateRails = () => {
    document.querySelectorAll('.rail-wrap').forEach((wrap) => {
      const grid = wrap.querySelector('.discover-grid');
      if (!grid) return;
      const max = grid.scrollWidth - grid.clientWidth;
      const prev = wrap.querySelector('.rail-arrow.is-prev');
      const next = wrap.querySelector('.rail-arrow.is-next');
      const canPrev = grid.scrollLeft > 2;
      const canNext = max > 2 && grid.scrollLeft < max - 2;
      if (prev) {
        prev.classList.toggle('is-on', canPrev);
        prev.disabled = !canPrev;
      }
      if (next) {
        next.classList.toggle('is-on', canNext);
        next.disabled = !canNext;
      }
    });
  };
  document.querySelectorAll('.rail-arrow').forEach((btn) => {
    btn.addEventListener('click', () => {
      const grid = document.getElementById(btn.dataset.rail);
      if (!grid) return;
      const step = Math.max(280, Math.round(grid.clientWidth * 0.8));
      grid.scrollBy({ left: btn.classList.contains('is-next') ? step : -step, behavior: 'smooth' });
      window.setTimeout(updateRails, 420);
    });
  });
  [playlistGrid, chartGrid].forEach((grid) => {
    if (grid) grid.addEventListener('scroll', updateRails, { passive: true });
  });

  const discoverCard = (source, item, kind) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'discover-card';
    btn.dataset.kind = kind;
    btn.dataset.id = item.id;

    const cover = document.createElement('div');
    cover.className = 'discover-cover';
    const initial = document.createElement('span');
    initial.textContent = String(item.title || '♪').slice(0, 1);
    cover.appendChild(initial);
    if (item.cover) {
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = item.cover;
      img.onerror = () => img.remove();
      cover.appendChild(img);
    }

    const body = document.createElement('div');
    body.className = 'discover-body';
    const title = document.createElement('b');
    title.textContent = item.title || '';
    const meta = document.createElement('small');
    if (kind === 'playlist') {
      meta.textContent = countText(item.playCount) + ' 播放 · ' + (item.trackCount || 0) + ' 首';
    } else if (kind === 'daily') {
      meta.textContent = '每日推荐 · ' + (item.count || 0) + ' 首';
    } else {
      meta.textContent = '排行榜 · ' + (item.subtitle || '实时更新');
    }
    body.append(title, meta);
    btn.append(cover, body);
    btn.addEventListener('click', () => openDiscoverItem(source, item, kind));
    return btn;
  };

  const paintDiscover = (data, source) => {
    dailyGrid.replaceChildren();
    playlistGrid.replaceChildren();
    chartGrid.replaceChildren();

    const daily = data && data.daily;
    dailySection.hidden = !daily;
    if (daily) dailyGrid.appendChild(discoverCard(source, daily, 'daily'));

    const playlists = (data && Array.isArray(data.playlists)) ? data.playlists : [];
    playlistSection.hidden = !playlists.length;
    playlists.forEach((item) => playlistGrid.appendChild(discoverCard(source, item, 'playlist')));

    const charts = (data && Array.isArray(data.charts)) ? data.charts : [];
    chartSection.hidden = !charts.length;
    charts.forEach((item) => chartGrid.appendChild(discoverCard(source, item, 'chart')));

    const any = !!daily || playlists.length > 0 || charts.length > 0;
    discoverEmpty.hidden = any;
    if (!any) {
      discoverEmpty.textContent = (SOURCE_LABELS[source] || '平台') + '暂时没有推荐，先搜索听听。';
    }
    window.requestAnimationFrame(updateRails);
  };

  const renderDiscover = (source) => {
    if (!source) source = searchSource;
    discoverSource.textContent = (SOURCE_LABELS[source] || '音乐') + ' · 发现';
    const seq = ++discoverSeq;
    discoverLoading = seq;
    const cached = discoverCache[source];
    if (cached) {
      paintDiscover(cached, source);
    } else {
      discoverEmpty.hidden = false;
      discoverEmpty.textContent = '正在加载推荐…';
      dailySection.hidden = true;
      playlistSection.hidden = true;
      chartSection.hidden = true;
      dailyGrid.replaceChildren();
      playlistGrid.replaceChildren();
      chartGrid.replaceChildren();
    }

    fetch('/api/music/discover?source=' + encodeURIComponent(source), {
      headers: { Accept: 'application/json' },
    }).then((res) => (res.ok ? res.json() : null)).then((data) => {
      if (seq !== discoverSeq || source !== searchSource) return;
      discoverLoading = 0;
      const hasData = data && (data.daily || (data.playlists && data.playlists.length) || (data.charts && data.charts.length));
      if (!hasData) {
        if (!cached) {
          discoverEmpty.hidden = false;
          discoverEmpty.textContent = data && data.error
            ? '推荐没有接通，稍后再试。'
            : (SOURCE_LABELS[source] || '平台') + '暂时没有推荐，先搜索听听。';
        }
        return;
      }
      discoverCache[source] = data;
      try {
        localStorage.setItem(discoverCacheKey(source), JSON.stringify({ t: Date.now(), data }));
      } catch (e) { /* 隐私模式 */ }
      paintDiscover(data, source);
    }).catch(() => {
      if (seq !== discoverSeq) return;
      discoverLoading = 0;
      if (!cached) {
        discoverEmpty.hidden = false;
        discoverEmpty.textContent = '推荐没有接通，稍后再试。';
      }
    });
  };

  const applyDiscoverQueue = (source, item, kind, songs) => {
    queue = songs.map(normalizeTrack).filter(Boolean);
    if (!queue.length) {
      setHint('这个歌单暂时没有可播放的曲目', true);
      return;
    }
    queueBackTo = 'discover';
    queueIsSearch = false;
    queueTitle = item.title || '歌单';
    queueChip = (SOURCE_LABELS[source] || '音乐') + ' · '
      + (kind === 'chart' ? '排行榜' : (kind === 'daily' ? '每日推荐' : '歌单'));
    shuffleHistory = [];
    sourceChip.innerHTML = '<i aria-hidden="true"></i>' + queueChip;
    backBtn.hidden = false;
    renderQueue();
    switchPanelTab('queue');
    setHint('已载入「' + queueTitle + '」 · 轻触曲目播放');
  };

  const openDiscoverItem = async (source, item, kind) => {
    const key = source + ':' + item.id;
    const cached = playlistCache.get(key);
    if (cached) {
      applyDiscoverQueue(source, item, kind, cached);
      return;
    }
    setHint('正在载入「' + item.title + '」…');
    try {
      const res = await fetch('/api/music/playlist?source=' + encodeURIComponent(source)
        + '&id=' + encodeURIComponent(item.id) + '&limit=100', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setHint('登录网易云后才能查看每日推荐', true);
        openPlatform();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !Array.isArray(data.songs)) throw new Error('bad_payload');
      if (!data.songs.length) {
        setHint('这个歌单暂时没有可播放的曲目', true);
        return;
      }
      playlistCache.set(key, data.songs);
      applyDiscoverQueue(source, item, kind, data.songs);
    } catch (e) {
      setHint('歌单没有载入，稍后再试', true);
    }
  };

  discoverRefresh.addEventListener('click', () => {
    const source = searchSource;
    delete discoverCache[source];
    try { localStorage.removeItem(discoverCacheKey(source)); } catch (e) { /* 隐私模式 */ }
    renderDiscover(source);
  });

  /* ---------- 我的：本地收藏 / 歌单 / 专辑 ---------- */
  let mineTab = 'playlists';
  let library = { source: 'netease', playlists: [], albums: [] };
  let libraryState = 'idle';
  let librarySeq = 0;

  const activeUser = () => (
    searchSource === 'qq' ? qqUser : (searchSource === 'kugou' ? kugouUser : platformUser)
  );
  const activeSourceLabel = () => SOURCE_LABELS[searchSource] || '音乐';
  const activeAccountLabel = () => (
    searchSource === 'qq' ? 'QQ 音乐' : (searchSource === 'kugou' ? '酷狗音乐' : '网易云')
  );

  const resetMineLibrary = (force) => {
    librarySeq += 1;
    library = { source: searchSource, playlists: [], albums: [] };
    libraryState = activeUser() ? 'idle' : 'need-login';
    paintMineAccount();
    paintMineLists();
    if (!myPanel.hidden && activeUser()) ensureLibrary(!!force);
  };

  const paintMineAccount = () => {
    const user = activeUser();
    const signed = !!user;
    const label = activeAccountLabel();
    const avatar = signed ? String(user.avatar || '') : '';
    myAvatar.hidden = !avatar;
    myAvatarGlyph.hidden = !!avatar;
    if (avatar) {
      myAvatar.src = avatar;
      myAvatar.onerror = () => {
        myAvatar.hidden = true;
        myAvatarGlyph.hidden = false;
      };
    }
    const fallbackName = searchSource === 'qq'
      ? 'QQ 音乐用户'
      : (searchSource === 'kugou' ? '酷狗音乐用户' : '网易云用户');
    myName.textContent = signed ? (user.nickname || fallbackName) : '未登录' + label;
    if (!signed) {
      myMeta.textContent = '登录后可同步歌单、收藏专辑与推荐内容';
    } else if (searchSource === 'netease') {
      myMeta.textContent = Number(user.vipType) > 0
        ? 'VIP 账号 · 歌单与收藏已连接'
        : '网易云账号 · 歌单与收藏已连接';
    } else {
      myMeta.textContent = label + '账号 · 歌单与收藏已连接';
    }
    if (sourceAccountName) {
      sourceAccountName.textContent = signed ? (user.nickname || fallbackName) : '登录' + label;
    }
    if (sourceAccountMeta) {
      sourceAccountMeta.textContent = !signed
        ? '登录后同步歌单与收藏'
        : (searchSource === 'netease' && Number(user.vipType) > 0
          ? '网易云 VIP · 已连接'
          : label + ' · 已连接');
    }
    if (sourceAvatar) {
      sourceAvatar.hidden = !avatar;
      if (avatar) {
        sourceAvatar.src = avatar;
        sourceAvatar.onerror = () => {
          sourceAvatar.hidden = true;
          if (sourceAvatarGlyph) sourceAvatarGlyph.hidden = false;
        };
      }
    }
    if (sourceAvatarGlyph) sourceAvatarGlyph.hidden = !!avatar;
  };

  const mineState = (el, text, action) => {
    el.replaceChildren();
    if (!text) {
      el.hidden = true;
      return;
    }
    el.hidden = false;
    el.textContent = text;
    if (action) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = action.label;
      btn.addEventListener('click', action.onClick);
      el.appendChild(btn);
    }
  };

  const mineCard = (item) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'my-card';

    const cover = document.createElement('span');
    cover.className = 'my-card-cover';
    const initial = document.createElement('span');
    initial.textContent = String(item.title || '♪').slice(0, 1);
    cover.appendChild(initial);
    if (item.cover) {
      const img = document.createElement('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = item.cover;
      img.onerror = () => img.remove();
      cover.appendChild(img);
    }

    const body = document.createElement('span');
    body.className = 'my-card-body';
    const title = document.createElement('b');
    title.textContent = item.title || '';
    const meta = document.createElement('small');
    meta.textContent = item.meta || '';
    body.append(title, meta);

    btn.append(cover, body);
    btn.addEventListener('click', item.onClick);
    return btn;
  };

  const paintMineLists = () => {
    myPlaylistGrid.replaceChildren();
    myCollectedGrid.replaceChildren();
    myAlbumGrid.replaceChildren();

    const label = activeAccountLabel();
    if (!activeUser()) {
      libraryState = 'need-login';
      mineState(myPlaylistState, '登录' + label + '后，这里会出现你创建的歌单与「我喜欢的音乐」。', { label: '扫码登录', onClick: openPlatform });
      mineState(myCollectedState, '登录' + label + '后，这里会出现你收藏的歌单。', { label: '扫码登录', onClick: openPlatform });
      mineState(myAlbumState, '登录' + label + '后，这里会出现你收藏的专辑。', { label: '扫码登录', onClick: openPlatform });
      return;
    }
    if (library.source !== searchSource || libraryState === 'loading' || libraryState === 'idle') {
      mineState(myPlaylistState, '正在同步你的歌单…');
      mineState(myCollectedState, '正在同步收藏歌单…');
      mineState(myAlbumState, '正在同步收藏专辑…');
      return;
    }
    if (libraryState === 'error') {
      const retry = { label: '重新同步', onClick: () => ensureLibrary(true) };
      mineState(myPlaylistState, label + '的歌单没有同步成功，稍后再试。', retry);
      mineState(myCollectedState, '收藏歌单没有同步成功，稍后再试。', retry);
      mineState(myAlbumState, '收藏专辑没有同步成功，稍后再试。', retry);
      return;
    }

    const allPlaylists = library.playlists || [];
    const created = allPlaylists.filter((item) => !item.subscribed);
    const collected = allPlaylists.filter((item) => item.subscribed);

    mineState(myPlaylistState, created.length ? '' : '还没有创建歌单，去发现页逛逛。');
    created.forEach((item) => {
      const special = item.specialType === 5;
      myPlaylistGrid.appendChild(mineCard({
        title: item.title,
        cover: item.cover,
        meta: special
          ? '我喜欢的音乐' + (item.trackCount ? ' · ' + item.trackCount + ' 首' : '')
          : (item.creator ? 'by ' + item.creator : '歌单') + (item.trackCount ? ' · ' + item.trackCount + ' 首' : ''),
        onClick: () => openMinePlaylist(item),
      }));
    });

    mineState(myCollectedState, collected.length ? '' : '还没有收藏歌单，去发现页逛逛。');
    collected.forEach((item) => {
      myCollectedGrid.appendChild(mineCard({
        title: item.title,
        cover: item.cover,
        meta: (item.creator ? 'by ' + item.creator : '收藏歌单') + (item.trackCount ? ' · ' + item.trackCount + ' 首' : ''),
        onClick: () => openMinePlaylist(item),
      }));
    });

    const albums = library.albums || [];
    mineState(myAlbumState, albums.length ? '' : '还没有收藏专辑，去发现页逛逛。');
    albums.forEach((item) => {
      myAlbumGrid.appendChild(mineCard({
        title: item.title,
        cover: item.cover,
        meta: (item.artist || '专辑') + (item.size ? ' · ' + item.size + ' 首' : ''),
        onClick: () => openMineAlbum(item),
      }));
    });
  };

  const ensureLibrary = (force) => {
    if (!activeUser()) {
      paintMineLists();
      return;
    }
    if (!force && library.source === searchSource
      && (libraryState === 'loading' || libraryState === 'ready')) {
      paintMineLists();
      return;
    }
    libraryState = 'loading';
    library = { source: searchSource, playlists: [], albums: [] };
    paintMineLists();
    const seq = ++librarySeq;
    const source = searchSource;
    fetch('/api/music/library?source=' + encodeURIComponent(source), {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    }).then(async (res) => {
      if (res.status === 401) return { error: 'login_required' };
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error('bad_response');
      return data;
    }).then((data) => {
      if (seq !== librarySeq || source !== searchSource) return;
      if (data.error) throw new Error(data.error);
      library = {
        source,
        playlists: Array.isArray(data.playlists) ? data.playlists : [],
        albums: Array.isArray(data.albums) ? data.albums : [],
      };
      libraryState = 'ready';
      paintMineLists();
    }).catch(() => {
      if (seq !== librarySeq || source !== searchSource) return;
      libraryState = 'error';
      paintMineLists();
    });
  };

  const openMineQueue = (title, chip, songs) => {
    queue = songs.map(normalizeTrack).filter(Boolean);
    if (!queue.length) {
      setHint('这个内容暂时没有可播放的曲目', true);
      return;
    }
    queueBackTo = 'mine';
    queueIsSearch = false;
    queueTitle = title || '我的歌单';
    queueChip = chip || (activeSourceLabel() + ' · 歌单');
    shuffleHistory = [];
    sourceChip.innerHTML = '<i aria-hidden="true"></i>' + queueChip;
    backBtn.hidden = false;
    renderQueue();
    switchPanelTab('queue');
    setHint('已载入「' + queueTitle + '」 · 轻触曲目播放');
  };

  const openMinePlaylist = async (item) => {
    const source = searchSource;
    const label = activeSourceLabel();
    const key = source + ':playlist:' + item.id;
    const cached = playlistCache.get(key);
    if (cached) {
      openMineQueue(item.title, label + ' · 歌单', cached);
      return;
    }
    setHint('正在载入「' + item.title + '」…');
    try {
      const res = await fetch('/api/music/playlist?source=' + encodeURIComponent(source)
        + '&id=' + encodeURIComponent(item.id) + '&limit=200', {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setHint('登录' + label + '后才能打开这个歌单', true);
        openPlatform();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !Array.isArray(data.songs)) throw new Error('bad_payload');
      playlistCache.set(key, data.songs);
      if (source !== searchSource) return;
      openMineQueue(data.title || item.title, label + ' · 歌单', data.songs);
    } catch (e) {
      setHint('歌单没有载入，稍后再试', true);
    }
  };

  const openMineAlbum = async (item) => {
    const source = searchSource;
    const label = activeSourceLabel();
    const key = source + ':album:' + item.id;
    const cached = playlistCache.get(key);
    if (cached) {
      openMineQueue(item.title, label + ' · 专辑', cached);
      return;
    }
    setHint('正在载入专辑「' + item.title + '」…');
    try {
      const res = await fetch('/api/music/album?source=' + encodeURIComponent(source)
        + '&id=' + encodeURIComponent(item.id), {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      if (res.status === 401) {
        setHint('登录' + label + '后才能打开这张专辑', true);
        openPlatform();
        return;
      }
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !Array.isArray(data.songs)) throw new Error('bad_payload');
      playlistCache.set(key, data.songs);
      if (source !== searchSource) return;
      openMineQueue(data.title || item.title, label + ' · 专辑', data.songs);
    } catch (e) {
      setHint('专辑没有载入，稍后再试', true);
    }
  };

  /* ---------- 专辑 / 艺人详情 ---------- */
  const setDetailCover = (src) => {
    detailCover.replaceChildren();
    if (src) {
      const img = document.createElement('img');
      img.alt = '';
      img.src = thumb(src);
      img.addEventListener('error', () => img.remove(), { once: true });
      detailCover.appendChild(img);
    } else {
      const glyph = document.createElement('span');
      glyph.textContent = '♪';
      detailCover.appendChild(glyph);
    }
  };

  const paintDetailHeader = () => {
    detailKicker.textContent = detailKind === 'artist' ? 'ARTIST' : 'ALBUM';
    detailName.textContent = detailTitle || (detailKind === 'artist' ? '艺人' : '专辑');
    detailMeta.textContent = detailMetaText;
    detailBrief.hidden = !detailBriefText;
    detailBrief.textContent = detailBriefText;
    detailSongsTitle.textContent = detailSongsLabel;
    setDetailCover(detailCoverSrc);
  };

  const renderDetailTracks = () => {
    detailTrackList.replaceChildren();
    const frag = document.createDocumentFragment();
    detailQueue.forEach((track, index) => frag.appendChild(buildRow(track, index, {
      onPlay: playDetailTrack,
    })));
    detailTrackList.appendChild(frag);
    detailSongsCount.textContent = detailQueue.length ? detailQueue.length + ' 首' : '';
    detailSongsEmpty.hidden = detailQueue.length > 0;
    if (!detailQueue.length) {
      detailSongsEmpty.textContent = detailKind === 'artist'
        ? '暂时没有可播放的歌曲。'
        : '这张专辑暂时没有可播放的曲目。';
    }
    detailPlay.disabled = !detailQueue.length;
    syncActive();
  };

  const renderDetailAlbums = () => {
    detailAlbumGrid.replaceChildren();
    detailAlbumsSection.hidden = !detailAlbums.length;
    detailAlbums.forEach((album) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'discover-card';
      const cover = document.createElement('div');
      cover.className = 'discover-cover';
      const initial = document.createElement('span');
      initial.textContent = String(album.title || '♪').slice(0, 1);
      cover.appendChild(initial);
      if (album.cover) {
        const img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.src = thumb(album.cover);
        img.onerror = () => img.remove();
        cover.appendChild(img);
      }
      const body = document.createElement('div');
      body.className = 'discover-body';
      const title = document.createElement('b');
      title.textContent = album.title || '';
      const meta = document.createElement('small');
      meta.textContent = (album.artist || '专辑') + (album.size ? ' · ' + album.size + ' 首' : '');
      body.append(title, meta);
      card.append(cover, body);
      card.addEventListener('click', () => openAlbumPage({
        source: detailSource,
        albumId: album.id,
        title: album.title,
        artist: album.artist,
        cover: album.cover,
      }));
      detailAlbumGrid.appendChild(card);
    });
  };

  const playDetailTrack = (index) => {
    const track = detailQueue[index];
    if (!track) return;
    queue = detailQueue.slice();
    queueTitle = detailTitle || (detailKind === 'artist' ? '艺人' : '专辑');
    queueChip = detailChip;
    queueIsSearch = false;
    queueBackTo = 'detail';
    shuffleHistory = [];
    renderQueue();
    setTrack(index, true);
    setHint('正在播放 · ' + (track.title || ''));
  };

  const captureDetail = () => ({
    kind: detailKind,
    source: detailSource,
    title: detailTitle,
    chip: detailChip,
    backTo: detailBackTo,
    songs: detailQueue.slice(),
    albums: detailAlbums.slice(),
    cover: detailCoverSrc,
    meta: detailMetaText,
    brief: detailBriefText,
    songsLabel: detailSongsLabel,
  });

  const applyDetailSnapshot = (snap) => {
    detailSeq += 1;
    detailKind = snap.kind;
    detailSource = snap.source;
    detailTitle = snap.title;
    detailChip = snap.chip;
    detailBackTo = snap.backTo;
    detailQueue = snap.songs.slice();
    detailAlbums = snap.albums.slice();
    detailCoverSrc = snap.cover;
    detailMetaText = snap.meta;
    detailBriefText = snap.brief;
    detailSongsLabel = snap.songsLabel;
    paintDetailHeader();
    renderDetailTracks();
    renderDetailAlbums();
    switchPanelTab('detail');
    detailPanel.scrollTop = 0;
  };

  const prepareDetail = (opts) => {
    if (!detailPanel.hidden) detailStack.push(captureDetail());
    detailSeq += 1;
    detailKind = opts.kind;
    detailSource = opts.source;
    detailTitle = opts.title || (opts.kind === 'artist' ? '艺人' : '专辑');
    detailChip = opts.chip;
    detailBackTo = opts.backTo || lastTabView || 'discover';
    detailQueue = [];
    detailAlbums = [];
    detailCoverSrc = opts.cover || '';
    detailMetaText = opts.meta || '';
    detailBriefText = '';
    detailSongsLabel = opts.kind === 'artist' ? '热门歌曲' : '曲目';
    paintDetailHeader();
    renderDetailTracks();
    renderDetailAlbums();
    detailSongsEmpty.hidden = false;
    detailSongsEmpty.textContent = '正在载入…';
    switchPanelTab('detail');
    detailPanel.scrollTop = 0;
  };

  const openAlbumPage = async (opts) => {
    const source = SOURCE_LABELS[opts.source] ? opts.source : searchSource;
    const albumId = String(opts.albumId || '');
    if (!albumId) {
      setHint('这张专辑暂时没有可用的详情', true);
      return;
    }
    const label = SOURCE_LABELS[source] || '音乐';
    const backTo = detailPanel.hidden
      ? (!list.hidden ? 'queue' : (lastTabView || 'discover'))
      : 'detail';
    prepareDetail({
      kind: 'album',
      source,
      title: opts.title || '专辑',
      cover: opts.cover || '',
      meta: opts.artist || '',
      chip: label + ' · 专辑',
      backTo,
    });
    const seq = detailSeq;
    try {
      const res = await fetch('/api/music/album?source=' + encodeURIComponent(source)
        + '&id=' + encodeURIComponent(albumId), {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (seq !== detailSeq) return;
      if (!res.ok || !data || !Array.isArray(data.songs)) throw new Error('bad_payload');
      detailTitle = data.title || detailTitle;
      detailMetaText = [data.artist || opts.artist || '', data.songs.length ? data.songs.length + ' 首' : '']
        .filter(Boolean).join(' · ');
      detailCoverSrc = data.cover || detailCoverSrc;
      detailQueue = data.songs.map(normalizeTrack).filter(Boolean);
      paintDetailHeader();
      renderDetailTracks();
    } catch (e) {
      if (seq !== detailSeq) return;
      detailSongsEmpty.hidden = false;
      detailSongsEmpty.textContent = '专辑没有载入，稍后再试。';
      setHint('专辑没有载入，稍后再试', true);
    }
  };

  const openArtistPage = async (opts) => {
    const source = SOURCE_LABELS[opts.source] ? opts.source : searchSource;
    const name = String(opts.name || '').trim();
    if (!name) return;
    const label = SOURCE_LABELS[source] || '音乐';
    const backTo = detailPanel.hidden
      ? (!list.hidden ? 'queue' : (lastTabView || 'discover'))
      : 'detail';
    prepareDetail({
      kind: 'artist',
      source,
      title: name,
      cover: '',
      meta: '正在载入…',
      chip: label + ' · 艺人',
      backTo,
    });
    const seq = detailSeq;
    try {
      const query = new URLSearchParams({ source, name });
      if (opts.artistId) query.set('id', String(opts.artistId));
      const res = await fetch('/api/music/artist?' + query.toString(), {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (seq !== detailSeq) return;
      if (!res.ok || !data) throw new Error('bad_payload');
      detailTitle = data.name || name;
      detailCoverSrc = data.avatar || '';
      detailMetaText = [
        data.songCount ? data.songCount + ' 首' : '',
        data.albumCount ? data.albumCount + ' 张专辑' : '',
      ].filter(Boolean).join(' · ') || '艺人';
      detailBriefText = String(data.brief || '').trim();
      detailQueue = (Array.isArray(data.songs) ? data.songs : []).map(normalizeTrack).filter(Boolean);
      detailAlbums = Array.isArray(data.albums) ? data.albums : [];
      paintDetailHeader();
      renderDetailTracks();
      renderDetailAlbums();
    } catch (e) {
      if (seq !== detailSeq) return;
      detailSongsEmpty.hidden = false;
      detailSongsEmpty.textContent = '艺人信息没有载入，稍后再试。';
      setHint('艺人信息没有载入，稍后再试', true);
    }
  };

  const leaveDetail = () => {
    const parent = detailStack.pop();
    if (parent) {
      applyDetailSnapshot(parent);
      return;
    }
    const target = detailBackTo && detailBackTo !== 'detail'
      ? detailBackTo
      : (lastTabView || 'discover');
    switchPanelTab(target);
  };

  detailPlay.addEventListener('click', () => playDetailTrack(0));
  detailBack.addEventListener('click', () => leaveDetail());

  function setMineTab(name) {
    mineTab = name;
    mySegBtns.forEach((btn) => {
      const on = btn.dataset.myTab === name;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', String(on));
    });
    myLocalView.hidden = name !== 'local';
    myPlaylistView.hidden = name !== 'playlists';
    myCollectedView.hidden = name !== 'collected';
    myAlbumView.hidden = name !== 'albums';
    myScroll.scrollTop = 0;
    if (name === 'local') {
      renderSaved();
    } else {
      ensureLibrary(false);
    }
  }

  mySegBtns.forEach((btn) => btn.addEventListener('click', () => setMineTab(btn.dataset.myTab)));
  if (myLocalLink) {
    myLocalLink.addEventListener('click', () => {
      if (!savedTracks.length) {
        setHint('本地收藏还是空的，点歌曲右侧的 + 添加', true);
        return;
      }
      playSaved(0);
    });
  }

  /* ---------- 面板切换 ---------- */
  const reduceMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const animatePanel = (el) => {
    if (!el || reduceMotionQuery.matches || typeof el.animate !== 'function') return;
    el.animate(
      [{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
      { duration: 280, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
    );
  };

  function switchPanelTab(name, opts) {
    const isQueue = name === 'queue';
    const isDiscover = name === 'discover';
    const isMine = name === 'mine';
    const isLyrics = name === 'lyrics';
    const isDetail = name === 'detail';
    if (isDiscover || isMine) queueBackTo = '';
    if (!isDetail) detailStack.length = 0;
    const tabQueueOn = isQueue || (isDetail && detailBackTo === 'queue');
    const tabDiscoverOn = isDiscover
      || (isDetail && detailBackTo !== 'mine' && detailBackTo !== 'queue');
    const tabMineOn = isMine || (isDetail && detailBackTo === 'mine');
    tabQueue.classList.toggle('is-active', tabQueueOn);
    tabDiscover.classList.toggle('is-active', tabDiscoverOn);
    tabMine.classList.toggle('is-active', tabMineOn);
    tabLyrics.classList.toggle('is-active', isLyrics);
    tabQueue.setAttribute('aria-selected', String(tabQueueOn));
    tabDiscover.setAttribute('aria-selected', String(tabDiscoverOn));
    tabMine.setAttribute('aria-selected', String(tabMineOn));
    tabLyrics.setAttribute('aria-selected', String(isLyrics));
    if (topTabDiscover) {
      topTabDiscover.classList.toggle('is-active', tabDiscoverOn);
      topTabDiscover.setAttribute('aria-selected', String(tabDiscoverOn));
    }
    if (topTabMine) {
      topTabMine.classList.toggle('is-active', tabMineOn);
      topTabMine.setAttribute('aria-selected', String(tabMineOn));
    }
    if (queueBtn) queueBtn.classList.toggle('is-active', tabQueueOn);
    if (openLyricsBtn) openLyricsBtn.classList.toggle('is-active', isLyrics);
    if (queueMeta) queueMeta.hidden = !isQueue;
    if (panelTopline) panelTopline.hidden = !(isQueue || isLyrics);
    if (!isLyrics) lastView = name;
    if (!isQueue && !isLyrics && !isDetail) lastTabView = name;
    if (panelBack) panelBack.hidden = !(isQueue || isLyrics);
    list.hidden = !isQueue;
    discoverPanel.hidden = !isDiscover;
    myPanel.hidden = !isMine;
    lyricsPanel.hidden = !isLyrics;
    detailPanel.hidden = !isDetail;
    panelEmpty.hidden = isDetail || !isQueue || queue.length > 0;
    panelKicker.textContent = isDetail
      ? (detailKind === 'artist' ? 'ARTIST' : 'ALBUM')
      : (isQueue ? 'QUEUE' : (isDiscover ? 'DISCOVER' : (isMine ? 'LIBRARY' : 'LYRICS')));
    animatePanel(isDetail ? detailPanel
      : (isQueue ? list : (isDiscover ? discoverPanel : (isMine ? myPanel : lyricsPanel))));

    if (isQueue) {
      panelTitle.textContent = queueTitle;
      backBtn.hidden = !(queueIsSearch || queueBackTo);
      backBtn.textContent = queueBackTo === 'discover'
        ? '返回发现'
        : (queueBackTo === 'mine'
          ? '返回我的'
          : (queueBackTo === 'detail'
            ? (detailKind === 'artist' ? '返回艺人' : '返回专辑')
            : (queueIsSearch ? '返回发现' : '返回')));
      sourceChip.innerHTML = '<i aria-hidden="true"></i>' + queueChip;
    } else if (isDiscover) {
      panelTitle.textContent = '发现';
      backBtn.hidden = true;
      sourceChip.innerHTML = '<i aria-hidden="true"></i>' + (SOURCE_LABELS[searchSource] || '音乐');
      renderDiscover(searchSource);
    } else if (isMine) {
      panelTitle.textContent = '我的';
      backBtn.hidden = true;
      sourceChip.innerHTML = '<i aria-hidden="true"></i>' + activeSourceLabel() + ' · 我的';
      paintMineAccount();
      ensureLibrary(false);
      setMineTab(mineTab);
    } else if (isDetail) {
      panelTitle.textContent = detailTitle || (detailKind === 'artist' ? '艺人' : '专辑');
      backBtn.hidden = false;
      backBtn.textContent = detailBackTo === 'mine'
        ? '返回我的'
        : (detailBackTo === 'detail'
          ? '返回上一页'
          : (detailBackTo === 'queue' ? '返回播放队列' : '返回发现'));
      sourceChip.innerHTML = '<i aria-hidden="true"></i>' + detailChip;
    } else {
      panelTitle.textContent = current ? '歌词 · ' + current.title : '歌词';
      backBtn.hidden = true;
      sourceChip.innerHTML = '<i aria-hidden="true"></i>' + queueChip;
      window.requestAnimationFrame(() => {
        centerLyricsPadding();
        paintLyrics(audio.currentTime * 1000, true);
        startLyricsTicker();
      });
    }
    if (opts && opts.scroll) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  tabQueue.addEventListener('click', () => switchPanelTab('queue'));
  tabDiscover.addEventListener('click', () => switchPanelTab('discover'));
  tabMine.addEventListener('click', () => switchPanelTab('mine'));
  tabLyrics.addEventListener('click', () => switchPanelTab('lyrics'));
  if (topTabDiscover) topTabDiscover.addEventListener('click', () => switchPanelTab('discover'));
  if (topTabMine) topTabMine.addEventListener('click', () => switchPanelTab('mine'));
  if (queueBtn) queueBtn.addEventListener('click', () => switchPanelTab('queue'));
  if (panelBack) {
    panelBack.addEventListener('click', () => {
      if (!detailPanel.hidden) {
        leaveDetail();
        return;
      }
      if (!lyricsPanel.hidden) {
        switchPanelTab(lastView || 'discover');
        return;
      }
      const target = queueBackTo || lastTabView || 'discover';
      queueBackTo = '';
      switchPanelTab(target);
    });
  }
  openLyricsBtn.addEventListener('click', () => {
    if (!lyricsPanel.hidden) {
      switchPanelTab(lastView || 'discover');
      return;
    }
    switchPanelTab('lyrics', { scroll: window.innerWidth <= 980 });
  });
  window.addEventListener('resize', () => {
    centerLyricsPadding();
    updateRails();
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
    if (eqPresetLabel) eqPresetLabel.textContent = preset ? preset.label : '自定义';
    if (eqPresetMenu) {
      eqPresetMenu.querySelectorAll('.dropdown-item').forEach((item) => {
        const active = preset ? item.dataset.preset === preset.id : item.dataset.preset === 'custom';
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-selected', String(active));
      });
    }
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
        applyEq();
      });
      wrap.append(input, label);
      eqBands.appendChild(wrap);
    });

    const setMenuOpen = (open) => {
      eqPresetMenu.hidden = !open;
      eqPresetBtn.setAttribute('aria-expanded', String(open));
      if (open) {
        const active = eqPresetMenu.querySelector('.dropdown-item.is-active')
          || eqPresetMenu.querySelector('.dropdown-item');
        if (active) active.focus({ preventScroll: true });
      }
    };

    eqPresetMenu.replaceChildren();
    EQ_PRESETS.forEach((preset) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'dropdown-item';
      item.dataset.preset = preset.id;
      item.setAttribute('role', 'option');
      item.textContent = preset.label;
      item.addEventListener('click', () => {
        setMenuOpen(false);
        eqPresetBtn.focus({ preventScroll: true });
        eqGains = preset.gains.slice();
        applyEq();
      });
      eqPresetMenu.appendChild(item);
    });

    eqPresetBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      setMenuOpen(eqPresetMenu.hidden);
    });
    eqPresetMenu.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        eqPresetBtn.focus({ preventScroll: true });
      }
    });
    document.addEventListener('click', (e) => {
      if (eqPresetMenu.hidden) return;
      if (eqPresetMenu.contains(e.target) || eqPresetBtn.contains(e.target)) return;
      setMenuOpen(false);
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

  const trapModalFocus = (root) => {
    if (!root) return;
    root.addEventListener('keydown', (e) => {
      if (e.key !== 'Tab') return;
      const list = Array.from(root.querySelectorAll(
        'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
      )).filter((el) => el.offsetParent !== null);
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    });
  };

  const restoreFocus = (el) => {
    if (el && el.isConnected && el.offsetParent !== null) {
      el.focus();
      return;
    }
    if (sourceBtn) sourceBtn.focus();
  };

  let eqReturnFocus = null;
  let platformReturnFocus = null;
  trapModalFocus(platformModal);
  trapModalFocus(eqModal);

  const openEq = () => {
    eqReturnFocus = document.activeElement;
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
    restoreFocus(eqReturnFocus);
    eqReturnFocus = null;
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
    const wasSigned = !!platformUser;
    platformUser = user || null;
    const signed = !!platformUser;
    neteaseSession.hidden = !signed;
    neteaseLoginBtn.hidden = signed;

    if (wasSigned !== signed) {
      // 每日推荐与「我的」随登录状态变化，清掉旧数据避免串号
      delete discoverCache.netease;
      try { localStorage.removeItem(discoverCacheKey('netease')); } catch (e) { /* 隐私模式 */ }
      if (!discoverPanel.hidden) renderDiscover('netease');
      if (searchSource === 'netease') resetMineLibrary(true);
    }

    if (signed) {
      neteaseAvatar.src = platformUser.avatar || FALLBACK_AVATAR;
      neteaseAvatar.onerror = () => { neteaseAvatar.src = FALLBACK_AVATAR; };
      neteaseName.textContent = platformUser.nickname || '网易云用户';
      neteaseMeta.textContent = Number(platformUser.vipType) > 0
        ? 'VIP 账号 · 凭证已保存在服务端'
        : '凭证已保存在服务端';
      closeQr(true);
      if (current && current.source === 'netease' && isVip(current)) {
        setHint(audio.paused ? 'VIP 账号 · 完整播放' : '正在播放 · VIP 账号完整版');
      }
    }
    paintMineAccount();
    paintSourceOptions();
  };

  const setQqUser = (user) => {
    const wasSigned = !!qqUser;
    qqUser = user || null;
    const signed = !!qqUser;
    if (qqSession) qqSession.hidden = !signed;
    if (qqLoginBtn) qqLoginBtn.hidden = signed;
    if (signed) {
      if (qqAvatar) {
        qqAvatar.src = qqUser.avatar || FALLBACK_AVATAR;
        qqAvatar.onerror = () => { qqAvatar.src = FALLBACK_AVATAR; };
      }
      if (qqName) qqName.textContent = qqUser.nickname || 'QQ 音乐用户';
      if (qqMeta) qqMeta.textContent = '凭证已保存在服务端';
      if (qqCookieFallback) qqCookieFallback.open = false;
      closeQqQr();
      if (current && current.source === 'qq' && isVip(current)) {
        setHint(audio.paused ? 'QQ 音乐 · 完整播放' : '正在播放 · QQ 音乐完整版');
      }
    }
    if (wasSigned !== signed && searchSource === 'qq') resetMineLibrary(true);
    paintMineAccount();
    paintSourceOptions();
  };

  const setQqCookieMsg = (text, ok) => {
    if (!qqCookieMsg) return;
    qqCookieMsg.textContent = text || '';
    qqCookieMsg.hidden = !text;
    qqCookieMsg.classList.toggle('is-err', !!text && !ok);
    qqCookieMsg.classList.toggle('is-ok', !!ok);
  };

  const loginWithQqCookie = async () => {
    if (!qqCookieInput || !qqCookieBtn) return;
    const raw = qqCookieInput.value.trim();
    if (!raw) {
      setQqCookieMsg('先粘贴 QQ 音乐 Cookie 再提交。', false);
      qqCookieInput.focus();
      return;
    }
    qqCookieBtn.disabled = true;
    qqCookieBtn.textContent = '正在验证…';
    setQqCookieMsg('');
    try {
      const data = await fetchJson('/api/music/auth/qq/cookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookie: raw }),
      });
      if (!data || !data.user) throw new Error('bad_response');
      setQqUser(data.user);
      setHint('QQ 音乐已登录 · 凭证保存在服务端');
      qqCookieInput.value = '';
      if (qqCookieFallback) qqCookieFallback.open = false;
      setQqCookieMsg('');
    } catch (err) {
      const code = err && err.data && err.data.error;
      setQqCookieMsg(code === 'invalid_cookie'
        ? '这个 Cookie 无效或已经过期，重新登录 y.qq.com 后再复制一次。'
        : 'Cookie 没有接通，或缺少 qqmusic_uin / qqmusic_key。', false);
    } finally {
      qqCookieBtn.disabled = false;
      qqCookieBtn.textContent = '用 QQ Cookie 接入';
    }
  };

  let qqQrAbort = null;

  const stopQqQr = () => {
    qqQrOn = false;
    qqQrSeq += 1;
    if (qqQrAbort) {
      const controller = qqQrAbort;
      qqQrAbort = null;
      try { controller.abort(); } catch (e) { /* 已经结束 */ }
    }
  };

  const closeQqQr = () => {
    stopQqQr();
    if (qqQrPanel) qqQrPanel.hidden = true;
    if (qqQrImg) {
      qqQrImg.hidden = true;
      qqQrImg.removeAttribute('src');
    }
    if (qqQrRefresh) qqQrRefresh.hidden = true;
  };

  const finishQqLogin = async (msg, seq) => {
    try {
      const data = await fetchJson('/api/music/auth/qq/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: msg.token }),
      });
      if (seq !== qqQrSeq) return;
      if (!data || !data.user) throw new Error('bad_response');
      setQqUser(data.user);
      setHint('QQ 音乐已登录 · 凭证保存在服务端');
      closeQqQr();
    } catch (e) {
      if (seq !== qqQrSeq) return;
      qqQrStatus.textContent = '登录凭证没有保存，刷新二维码再试。';
      qqQrRefresh.hidden = false;
      qqQrOn = false;
    }
  };

  const startQqQr = async (attempt = 0) => {
    stopQqQr();
    closeQr(false);
    closeKugouQr();
    const seq = qqQrSeq;
    qqQrOn = true;
    if (qqQrPanel) qqQrPanel.hidden = false;
    if (qqQrImg) {
      qqQrImg.hidden = true;
      qqQrImg.removeAttribute('src');
    }
    if (qqQrRefresh) qqQrRefresh.hidden = true;
    qqQrStatus.textContent = '正在生成二维码…';
    scrollPanelIntoView(qqQrPanel);

    const controller = new AbortController();
    qqQrAbort = controller;
    let gotQr = false;
    let settled = false;
    let finishing = null;

    const handleLine = (line) => {
      let msg = null;
      try { msg = JSON.parse(line); } catch (e) { return null; }
      if (!msg || seq !== qqQrSeq) return null;
      if (msg.status === 'qr' && msg.image) {
        gotQr = true;
        qqQrImg.src = msg.image;
        qqQrImg.hidden = false;
        qqQrStatus.textContent = '打开 QQ 音乐 App，扫一扫登录';
        return msg;
      }
      if (msg.status === 'scanned') {
        qqQrStatus.textContent = '已扫码，请在手机上确认登录';
        return msg;
      }
      if (msg.status === 'expired') {
        settled = true;
        qqQrStatus.textContent = '二维码已过期，点下面刷新。';
        qqQrRefresh.hidden = false;
        qqQrOn = false;
        return msg;
      }
      if (msg.status === 'error') {
        settled = true;
        qqQrStatus.textContent = msg.message === 'no_cookie'
          ? '登录凭证没有同步，刷新二维码再扫一次。'
          : (msg.message === 'canceled'
            ? '手机上取消了登录，刷新二维码再试。'
            : '登录没有完成，刷新二维码再试。');
        qqQrRefresh.hidden = false;
        qqQrOn = false;
        return msg;
      }
      if (msg.status === 'ok') {
        settled = true;
        finishing = finishQqLogin(msg, seq);
        return msg;
      }
      return msg;
    };

    try {
      const res = await fetch('/api/music/auth/qq/qr', {
        method: 'POST',
        headers: { Accept: 'application/x-ndjson' },
        cache: 'no-store',
        signal: controller.signal,
      });
      if (!res.ok || !res.body) throw new Error('bad_response');
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let index = buffer.indexOf('\n');
        while (index >= 0) {
          const line = buffer.slice(0, index).trim();
          buffer = buffer.slice(index + 1);
          if (line) handleLine(line);
          index = buffer.indexOf('\n');
        }
      }
      if (buffer.trim()) handleLine(buffer.trim());
      if (finishing) await finishing;
      if (seq !== qqQrSeq) return;
      if (!settled) {
        qqQrStatus.textContent = '连接已断开，点下面刷新二维码再试。';
        qqQrRefresh.hidden = false;
        qqQrOn = false;
      }
    } catch (e) {
      if (controller.signal.aborted || seq !== qqQrSeq) return;
      // 网络抖动时静默再试一次；已经有二维码就不再重复生成
      if (!gotQr && attempt < 1) {
        window.setTimeout(() => {
          if (seq === qqQrSeq) startQqQr(attempt + 1);
        }, 700);
        return;
      }
      qqQrStatus.textContent = gotQr
        ? '扫码通道断开了，点下面刷新二维码再试。'
        : '二维码没有生成，点下面刷新再试。';
      qqQrRefresh.hidden = false;
      qqQrOn = false;
    } finally {
      if (qqQrAbort === controller) qqQrAbort = null;
    }
  };

  if (qqLoginBtn) qqLoginBtn.addEventListener('click', () => startQqQr());
  if (qqQrRefresh) qqQrRefresh.addEventListener('click', () => startQqQr());
  if (qqQrImg) {
    qqQrImg.addEventListener('error', () => {
      if (!qqQrOn || platformModal.hidden || (qqQrPanel && qqQrPanel.hidden)) return;
      qqQrImg.hidden = true;
      qqQrStatus.textContent = '二维码图片没有加载，点下面刷新。';
      qqQrRefresh.hidden = false;
    });
  }
  if (qqCookieBtn) qqCookieBtn.addEventListener('click', loginWithQqCookie);
  if (qqLogout) {
    qqLogout.addEventListener('click', async () => {
      try {
        await fetch('/api/music/auth/logout?source=qq', {
          method: 'POST',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
      } catch (e) { /* 忽略网络错误 */ }
      setQqUser(null);
      setHint('已退出 QQ 音乐 · 服务端凭证已清除');
    });
  }

  const setKugouUser = (user) => {
    const wasSigned = !!kugouUser;
    kugouUser = user || null;
    const signed = !!kugouUser;
    if (kugouSession) kugouSession.hidden = !signed;
    if (kugouLoginBtn) kugouLoginBtn.hidden = signed;
    if (signed) {
      clearTimeout(kgQrTimer);
      kgQrTimer = 0;
      kgQrKey = '';
      if (kugouQrPanel) kugouQrPanel.hidden = true;
      if (kugouAvatar) {
        kugouAvatar.src = kugouUser.avatar || FALLBACK_AVATAR;
        kugouAvatar.onerror = () => { kugouAvatar.src = FALLBACK_AVATAR; };
      }
      if (kugouName) kugouName.textContent = kugouUser.nickname || '酷狗音乐用户';
      if (kugouMeta) kugouMeta.textContent = '凭证已保存在服务端';
      if (kugouCookieFallback) kugouCookieFallback.open = false;
      if (current && current.source === 'kugou' && isVip(current)) {
        setHint(audio.paused ? '酷狗音乐 · 完整播放' : '正在播放 · 酷狗音乐完整版');
      }
    }
    if (wasSigned !== signed && searchSource === 'kugou') resetMineLibrary(true);
    paintMineAccount();
    paintSourceOptions();
  };

  const setKugouCookieMsg = (text, ok) => {
    if (!kugouCookieMsg) return;
    kugouCookieMsg.textContent = text || '';
    kugouCookieMsg.hidden = !text;
    kugouCookieMsg.classList.toggle('is-err', !!text && !ok);
    kugouCookieMsg.classList.toggle('is-ok', !!ok);
  };

  const loginWithKugouCookie = async () => {
    if (!kugouCookieInput || !kugouCookieBtn) return;
    const raw = kugouCookieInput.value.trim();
    if (!raw) {
      setKugouCookieMsg('先粘贴酷狗音乐 Cookie 再提交。', false);
      kugouCookieInput.focus();
      return;
    }
    kugouCookieBtn.disabled = true;
    kugouCookieBtn.textContent = '正在验证…';
    setKugouCookieMsg('');
    try {
      const data = await fetchJson('/api/music/auth/kugou/cookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookie: raw }),
      });
      if (!data || !data.user) throw new Error('bad_response');
      setKugouUser(data.user);
      setHint('酷狗音乐已登录 · 凭证保存在服务端');
      kugouCookieInput.value = '';
      if (kugouCookieFallback) kugouCookieFallback.open = false;
      setKugouCookieMsg('');
    } catch (err) {
      const code = err && err.data && err.data.error;
      setKugouCookieMsg(code === 'invalid_cookie'
        ? '这个 Cookie 无效或已经过期，重新登录 kugou.com 后再复制一次。'
        : 'Cookie 没有接通，或缺少 KuGoo 里的 userid / token。', false);
    } finally {
      kugouCookieBtn.disabled = false;
      kugouCookieBtn.textContent = '用酷狗 Cookie 接入';
    }
  };

  const stopKugouQr = () => {
    clearTimeout(kgQrTimer);
    kgQrTimer = 0;
    kgQrKey = '';
    kgQrSeq += 1;
  };

  const closeKugouQr = () => {
    stopKugouQr();
    if (kugouQrPanel) kugouQrPanel.hidden = true;
    if (kugouQrImg) {
      kugouQrImg.hidden = true;
      kugouQrImg.removeAttribute('src');
    }
    if (kugouQrRefresh) kugouQrRefresh.hidden = true;
  };

  let kgNetFails = 0;

  const pollKugouQr = async () => {
    if (!kgQrKey || platformModal.hidden || kugouQrPanel.hidden) return;
    const seq = kgQrSeq;
    const key = kgQrKey;
    try {
      const res = await fetch('/api/music/auth/kugou/qr-status', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: timeoutSignal(12000),
      });
      const data = await res.json().catch(() => null);
      if (seq !== kgQrSeq || key !== kgQrKey) return;
      if (!data) {
        kgQrTimer = window.setTimeout(pollKugouQr, 1600);
        return;
      }
      kgNetFails = 0;

      if (data.status === 'ok') {
        setKugouUser(data.user);
        setHint('酷狗音乐已登录 · 凭证保存在服务端');
        return;
      }
      if (data.status === 'expired') {
        kugouQrStatus.textContent = '二维码已过期，点下面刷新。';
        kugouQrRefresh.hidden = false;
        kgQrKey = '';
        return;
      }
      if (data.status === 'error') {
        kugouQrStatus.textContent = data.message === 'no_cookie'
          ? '登录凭证没有同步，刷新二维码再扫一次。'
          : '登录没有完成，刷新二维码再试。';
        kugouQrRefresh.hidden = false;
        kgQrKey = '';
        return;
      }
      if (data.status === 'scanned') {
        kugouQrStatus.textContent = '已扫码，请在手机上点「确认登录」';
      } else {
        kugouQrStatus.textContent = '打开酷狗音乐 App，扫一扫登录';
      }
      const delay = data.status === 'scanned' ? 900 : 1400;
      kgQrTimer = window.setTimeout(pollKugouQr, delay);
    } catch (e) {
      if (seq !== kgQrSeq) return;
      kgNetFails += 1;
      if (kgNetFails >= 6) {
        kugouQrStatus.textContent = '网络没有接通，点下面刷新二维码再试。';
        kugouQrRefresh.hidden = false;
        kgQrKey = '';
        return;
      }
      kgQrTimer = window.setTimeout(pollKugouQr, 1800);
    }
  };

  const startKugouQr = async (attempt = 0) => {
    closeQr(false);
    closeQqQr();
    const seq = ++kgQrSeq;
    clearTimeout(kgQrTimer);
    kgNetFails = 0;
    if (kugouQrPanel) kugouQrPanel.hidden = false;
    if (kugouQrImg) {
      kugouQrImg.hidden = true;
      kugouQrImg.removeAttribute('src');
    }
    if (kugouQrRefresh) kugouQrRefresh.hidden = true;
    kugouQrStatus.textContent = '正在生成二维码…';
    scrollPanelIntoView(kugouQrPanel);

    try {
      const data = await fetchJson('/api/music/auth/kugou/qr', {
        method: 'POST',
        signal: timeoutSignal(15000),
      });
      if (seq !== kgQrSeq) return;
      if (!data || !data.key || !data.image) throw new Error('no_key');
      kgQrKey = data.key;
      kugouQrImg.src = data.image;
      kugouQrImg.hidden = false;
      kugouQrStatus.textContent = '打开酷狗音乐 App，扫一扫登录';
      kgQrTimer = window.setTimeout(pollKugouQr, 800);
    } catch (e) {
      if (seq !== kgQrSeq) return;
      // 网络抖动时静默再试一次
      if (attempt < 1) {
        window.setTimeout(() => {
          if (seq === kgQrSeq) startKugouQr(attempt + 1);
        }, 700);
        return;
      }
      kugouQrStatus.textContent = '二维码没有生成，点下面刷新再试。';
      kugouQrRefresh.hidden = false;
    }
  };

  if (kugouLoginBtn) kugouLoginBtn.addEventListener('click', () => startKugouQr());
  if (kugouQrRefresh) kugouQrRefresh.addEventListener('click', () => startKugouQr());
  if (kugouQrImg) {
    kugouQrImg.addEventListener('error', () => {
      if (platformModal.hidden || (kugouQrPanel && kugouQrPanel.hidden)) return;
      kugouQrImg.hidden = true;
      kugouQrStatus.textContent = '二维码图片没有加载，点下面刷新。';
      kugouQrRefresh.hidden = false;
    });
  }
  if (kugouCookieBtn) kugouCookieBtn.addEventListener('click', loginWithKugouCookie);
  if (kugouLogout) {
    kugouLogout.addEventListener('click', async () => {
      try {
        await fetch('/api/music/auth/logout?source=kugou', {
          method: 'POST',
          headers: { Accept: 'application/json' },
          cache: 'no-store',
        });
      } catch (e) { /* 忽略网络错误 */ }
      setKugouUser(null);
      setHint('已退出酷狗音乐 · 服务端凭证已清除');
    });
  }

  const refreshPlatformSession = async () => {
    try {
      const data = await fetchJson('/api/music/auth/me');
      const accounts = (data && data.accounts) || {};
      setPlatformUser(accounts.netease || (data && data.loggedIn ? data.user : null));
      setQqUser(accounts.qq || null);
      setKugouUser(accounts.kugou || null);
    } catch (e) {
      /* 网络失败时保留当前显示，不把已登录误判成退出 */
    }
  };

  const loadQrLib = () => {
    if (window.QRCode) return Promise.resolve();
    if (!qrLibPromise) {
      let script = null;
      qrLibPromise = new Promise((resolve, reject) => {
        script = document.createElement('script');
        script.src = '/music/qrcode.min.js';
        script.async = true;
        script.onload = () => (window.QRCode ? resolve() : reject(new Error('qr_lib')));
        script.onerror = () => reject(new Error('qr_lib'));
        document.head.appendChild(script);
      }).catch((err) => {
        // 失败后清掉缓存和坏脚本，下次「刷新二维码」可以重新抓取
        qrLibPromise = null;
        if (script && script.parentNode) script.parentNode.removeChild(script);
        throw err;
      });
    }
    return qrLibPromise;
  };

  const fetchQrKey = async (attempt = 0) => {
    try {
      const data = await fetchJson('/api/music/auth/netease/qr', {
        method: 'POST',
        signal: timeoutSignal(15000),
      });
      if (!data || !data.key || !data.url) throw new Error('no_key');
      return { key: data.key, url: data.url, token: data.token || '', ts: Date.now() };
    } catch (e) {
      // 网络抖动时自动再试一次，别让二维码一直出不来
      if (attempt < 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 700));
        return fetchQrKey(attempt + 1);
      }
      throw e;
    }
  };

  const prefetchQr = () => {
    if (platformUser || qrKey) return Promise.resolve(null);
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
    qrNetFails = 0;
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
      // 直接读响应体：服务端可能用 502 带回 no_cookie / 新 token，
      // 不能因为状态码不是 200 就把这些信息丢掉。
      const res = await fetch('/api/music/auth/netease/qr-status?key=' + encodeURIComponent(key) + tokenQuery, {
        signal: timeoutSignal(12000),
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (qrKey !== key) return;
      if (data && data.token) qrToken = data.token;
      if (!data) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        qrTimer = window.setTimeout(pollQr, 1400);
        return;
      }
      qrNetFails = 0;

      if (data.status === 'ok') {
        setPlatformUser(data.user);
        setHint('网易云已登录 · 凭证保存在服务端');
        return;
      }
      if (data.status === 'expired') {
        qrStatus.textContent = '二维码已过期，点下面刷新。';
        qrRefresh.hidden = false;
        qrKey = '';
        return;
      }
      if (data.status === 'error') {
        if (data.message === 'risk_control' || Number(data.code) === 8821 || Number(data.code) === 8870) {
          qrStatus.textContent = '网易云触发了安全验证（' + (data.code || 8821) + '），稍后刷新二维码再试。';
          qrRefresh.hidden = false;
          qrKey = '';
          return;
        }
        if (data.message === 'no_cookie' && qrErrorRetry < 3) {
          // 网易云偶尔会在 803 后再补几次 cookie，多给它几次机会
          qrErrorRetry += 1;
          qrStatus.textContent = '已扫码，正在同步登录凭证…';
          qrTimer = window.setTimeout(pollQr, 1000);
          return;
        }
        qrStatus.textContent = data.message === 'no_cookie'
          ? '登录凭证没有同步，请刷新二维码再扫一次。'
          : '登录没有完成（' + (data.code || data.message || '未知') + '），刷新二维码再试。';
        qrRefresh.hidden = false;
        qrKey = '';
        return;
      }
      if (data.status === 'scanned') {
        qrStatus.textContent = '已扫码，请在手机上点「确认登录」';
      } else {
        qrStatus.textContent = '等待扫码…';
      }
      const delay = data.status === 'scanned' ? 800 : 1200;
      qrTimer = window.setTimeout(pollQr, delay);
    } catch (e) {
      if (qrKey !== key) return;
      qrNetFails += 1;
      if (qrNetFails >= 5) {
        qrStatus.textContent = '网络没有接通，点下面刷新二维码再试。';
        qrRefresh.hidden = false;
        qrKey = '';
        return;
      }
      qrTimer = window.setTimeout(pollQr, 1800);
    }
  };

  const startQr = async () => {
    closeQqQr();
    closeKugouQr();
    const seq = ++qrSeq;
    stopQr();
    qrErrorRetry = 0;
    qrPanel.hidden = false;
    qrBox.replaceChildren();
    qrStatus.textContent = '正在生成二维码…';
    qrRefresh.hidden = true;
    scrollPanelIntoView(qrPanel);

    // 兜底：二维码库或接口卡住时，别让面板永远停在“正在生成”
    const watchdog = window.setTimeout(() => {
      if (seq !== qrSeq || qrBox.childElementCount) return;
      qrStatus.textContent = '二维码没有生成，点下面刷新再试。';
      qrRefresh.hidden = false;
    }, 16000);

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
      qrStatus.textContent = '二维码没有生成，点下面刷新再试。';
      qrRefresh.hidden = false;
    } finally {
      window.clearTimeout(watchdog);
    }
  };

  const logoutPlatform = async () => {
    try {
      await fetch('/api/music/auth/logout?source=netease', {
        method: 'POST',
        headers: { Accept: 'application/json' },
        cache: 'no-store',
      });
    } catch (e) { /* 忽略网络错误 */ }
    qrPrefetch = null;
    setPlatformUser(null);
    setHint('已退出网易云 · 服务端凭证已清除');
  };

  const setCookieMsg = (text, ok) => {
    if (!cookieMsg) return;
    cookieMsg.textContent = text || '';
    cookieMsg.hidden = !text;
    cookieMsg.classList.toggle('is-err', !!text && !ok);
    cookieMsg.classList.toggle('is-ok', !!ok);
  };

  const openCookieFallback = () => {
    if (!cookieFallback) return;
    cookieFallback.open = true;
    window.setTimeout(() => { if (cookieInput) cookieInput.focus(); }, 120);
  };

  const loginWithCookie = async () => {
    if (!cookieInput || !cookieLoginBtn) return;
    const raw = cookieInput.value.trim();
    if (!raw) {
      setCookieMsg('先粘贴 MUSIC_U 再提交。', false);
      cookieInput.focus();
      return;
    }
    cookieLoginBtn.disabled = true;
    cookieLoginBtn.textContent = '正在验证…';
    setCookieMsg('');
    try {
      const data = await fetchJson('/api/music/auth/netease/cookie', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ cookie: raw }),
      });
      if (!data || !data.user) throw new Error('bad_response');
      setPlatformUser(data.user);
      setHint('网易云已登录 · 凭证保存在服务端');
      cookieInput.value = '';
      if (cookieFallback) cookieFallback.open = false;
      setCookieMsg('');
    } catch (err) {
      const code = err && err.data && err.data.error;
      setCookieMsg(code === 'invalid_cookie'
        ? '这个 Cookie 无效或已经过期，重新登录网易云后再复制一次。'
        : 'Cookie 没有接通，稍后再试。', false);
    } finally {
      cookieLoginBtn.disabled = false;
      cookieLoginBtn.textContent = '用 Cookie 接入';
    }
  };

  if (cookieLoginBtn) cookieLoginBtn.addEventListener('click', loginWithCookie);

  const openPlatform = () => {
    platformReturnFocus = document.activeElement;
    platformModal.hidden = false;
    document.body.style.overflow = 'hidden';
    const close = platformModal.querySelector('.platform-close');
    if (close) close.focus();
    loadQrLib().catch(() => {});
    refreshPlatformSession().then(() => {
      if (platformModal.hidden) return;
      // 打开弹窗就直接摆出当前音源的二维码，不用再点一次「扫码登录」
      if (searchSource === 'qq' && !qqUser) {
        if (qqQrPanel && (qqQrPanel.hidden || !qqQrImg.getAttribute('src'))) startQqQr();
      } else if (searchSource === 'kugou' && !kugouUser) {
        if (kugouQrPanel && (kugouQrPanel.hidden || !kugouQrImg.getAttribute('src'))) startKugouQr();
      } else if (!platformUser && qrPanel.hidden) {
        startQr();
      }
    });
  };

  const closePlatform = () => {
    platformModal.hidden = true;
    document.body.style.overflow = '';
    closeQr(false);
    closeKugouQr();
    closeQqQr();
    restoreFocus(platformReturnFocus);
    platformReturnFocus = null;
  };

  neteaseLoginBtn.addEventListener('click', startQr);
  qrRefresh.addEventListener('click', startQr);
  neteaseLogout.addEventListener('click', logoutPlatform);
  platformModal.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closePlatform));
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (themeMenu && !themeMenu.hidden) {
      closeThemeMenu();
      return;
    }
    if (sourceMenu && !sourceMenu.hidden) {
      closeSourceMenu();
      return;
    }
    if (!eqModal.hidden) {
      closeEq();
    } else if (!platformModal.hidden) {
      closePlatform();
    }
  });

  /* ---------- 互动：指针聚光 / 唱片倾斜 / 卡片微倾 / 顶栏状态 ---------- */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const reduceMotion = reduceMotionQuery.matches;

  const paintTopNav = () => {
    if (topNav) topNav.classList.toggle('is-stuck', window.scrollY > 8);
  };
  window.addEventListener('scroll', paintTopNav, { passive: true });
  paintTopNav();

  if (finePointer && !reduceMotion) {
    let raf = 0;
    let card = null;
    document.addEventListener('pointermove', (e) => {
      const next = e.target && e.target.closest ? e.target.closest('.discover-card') : null;
      if (!next) return;
      card = next;
      if (raf) return;
      raf = window.requestAnimationFrame(() => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width - 0.5;
        const py = (e.clientY - r.top) / r.height - 0.5;
        card.style.setProperty('--rx', (-py * 2.6).toFixed(2) + 'deg');
        card.style.setProperty('--ry', (px * 2.6).toFixed(2) + 'deg');
        raf = 0;
      });
    }, { passive: true });
    document.addEventListener('pointerout', (e) => {
      const out = e.target && e.target.closest ? e.target.closest('.discover-card') : null;
      if (!out) return;
      if (e.relatedTarget && out.contains(e.relatedTarget)) return;
      out.style.setProperty('--rx', '0deg');
      out.style.setProperty('--ry', '0deg');
    }, { passive: true });
  }

  /* ---------- 初始化 ---------- */
  /* 空闲时预热主站和求助站，跨副站切换少等一次往返 */
  const prefetchSites = () => {
    const conn = navigator.connection || {};
    if (conn.saveData || /^2g/.test(conn.effectiveType || '')) return;
    ['/main/', '/help/'].forEach((href) => {
      if (document.querySelector('link[rel="prefetch"][href="' + href + '"]')) return;
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.as = 'document';
      link.href = href;
      document.head.appendChild(link);
    });
  };
  if (window.requestIdleCallback) window.requestIdleCallback(prefetchSites, { timeout: 3000 });
  else window.setTimeout(prefetchSites, 2400);

  /* ---------- 移动端滚动提示 ---------- */
  let scrollHintRAF = 0;
  const syncScrollHint = () => {
    if (!scrollHint || !mainEl) return;
    const more = mainEl.scrollHeight - mainEl.scrollTop - mainEl.clientHeight > 48;
    scrollHint.classList.toggle('is-on', more);
  };
  if (mainEl) {
    mainEl.addEventListener('scroll', () => {
      if (scrollHintRAF) return;
      scrollHintRAF = window.requestAnimationFrame(() => {
        scrollHintRAF = 0;
        syncScrollHint();
      });
    }, { passive: true });
  }
  window.addEventListener('resize', syncScrollHint);
  window.setTimeout(syncScrollHint, 400);

  let savedVolume = 0.8;
  try {
    const raw = parseFloat(localStorage.getItem('bz:music:volume'));
    if (Number.isFinite(raw)) savedVolume = Math.max(0, Math.min(1, raw));
  } catch (e) { /* 隐私模式 */ }
  setVolume(savedVolume, true);

  try {
    eclipseUnlocked = localStorage.getItem(ECLIPSE_KEY) === '1';
    if (localStorage.getItem(THEME_KEY) === 'eclipse' && eclipseUnlocked) themeMode = 'eclipse';
  } catch (e) { /* 隐私模式 */ }
  paintThemeMenu();
  applyTheme(themeMode, false);

  updateModeUI();
  buildEqUI();
  setupMediaSession();
  renderSaved();
  renderQueue();
  if (queue.length) setTrack(0, false);
  else {
    titleEl.textContent = '还没有播放';
    artistEl.textContent = '从发现页挑一首';
    artistEl.classList.remove('is-link');
    artistEl.removeAttribute('title');
    sourceEl.textContent = '等待播放';
    setCover(FALLBACK_COVER);
    durEl.textContent = '00:00';
  }
  artistEl.addEventListener('click', () => {
    if (!current) return;
    const name = String(current.artist || '').split(' / ')[0];
    if (!name) return;
    openArtistPage({ source: current.source, artistId: current.artistId, name });
  });
  const applyShareQuery = () => {
    const params = new URLSearchParams(location.search);
    const q = (params.get('q') || '').trim();
    if (!q) return;
    const source = (params.get('source') || 'netease').toLowerCase();
    searchInput.value = q;
    searchClear.hidden = false;
    searchShell.classList.add('is-open');
    if (source === 'qq' && qqUser) setSearchSource('qq');
    else if (source === 'kugou' && kugouUser) setSearchSource('kugou');
    else if (source === 'netease') setSearchSource('netease');
    runSearch();
  };

  paintSeek();
  switchPanelTab('discover');
  paintSourceOptions();
  window.setTimeout(refreshPlatformSession, 1200);
  window.setTimeout(applyShareQuery, 1600);
  window.setTimeout(() => { loadQrLib().catch(() => {}); }, 1800);

  /* ---------- 对外接口：多人房间 / 跨页播放 ----------
     只开这几件：放某首、停、继续、跳、读状态。
     播放器内部结构不动，外面也不要伸手进来。 */
  const externalListeners = new Set();
  const emitExternal = () => {
    externalListeners.forEach((cb) => {
      try { cb(); } catch (e) { /* 一个订阅出错不影响其它 */ }
    });
  };
  ['play', 'pause', 'ended', 'seeked', 'loadedmetadata', 'playing'].forEach((ev) => {
    audio.addEventListener(ev, emitExternal);
  });

  const playExternal = (track, opts) => {
    const t = normalizeTrack(track);
    if (!t) return false;
    let idx = queue.findIndex((q) => trackKey(q) === trackKey(t));
    if (idx < 0) {
      queue.push(t);
      idx = queue.length - 1;
      renderQueue();
    }
    const same = current && trackKey(current) === trackKey(t);
    if (!same) setTrack(idx, false);
    const at = opts && Number.isFinite(opts.at) ? Math.max(0, opts.at) : 0;
    if (at > 0.5) {
      const apply = () => {
        try { audio.currentTime = at; } catch (e) { /* 还没准备好就算了 */ }
      };
      if (audio.readyState >= 1) apply();
      else audio.addEventListener('loadedmetadata', apply, { once: true });
    }
    if (!opts || opts.autoplay !== false) playAudio();
    return true;
  };

  window.BZMusic = {
    getState: () => ({
      track: current,
      playing: !!current && !audio.paused && !audio.ended,
      position: Number(audio.currentTime) || 0,
      duration: Number(audio.duration) || 0,
      queue: queue.length,
    }),
    playTrack: playExternal,
    play: () => playAudio(),
    pause: () => { if (!audio.paused) audio.pause(); },
    seek: (sec) => {
      const v = Number(sec);
      if (!Number.isFinite(v)) return;
      try { audio.currentTime = Math.max(0, v); } catch (e) { /* 忽略 */ }
    },
    on: (cb) => { externalListeners.add(cb); return () => externalListeners.delete(cb); },
  };
})();
