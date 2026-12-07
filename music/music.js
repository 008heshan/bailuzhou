/* ============================================================
   白鹭洲 · 音乐副站
   公开曲库搜索 + 后端音频代理 + 真实频谱 + 歌词 + 平台扫码登录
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
  const tabLyrics = $('#tabLyrics');
  const lyricsPanel = $('#lyricsPanel');
  const lyricsScroll = $('#lyricsScroll');
  const lyricsLines = $('#lyricsLines');
  const lyricsEmpty = $('#lyricsEmpty');
  const nowLyric = $('#nowLyric');
  const openLyricsBtn = $('#openLyricsBtn');
  const spectrum = $('#spectrum');

  const DEMO = [
    { id: 444323757, title: '我想（正式版）', artist: '法老 / 泠风', album: '东海岸', duration: 253897, cover: '/music/covers/1.jpg' },
    { id: 1325182498, title: 'stranger_think', artist: 'C418', album: '2 years of failure', duration: 247857, cover: '/music/covers/2.jpg' },
    { id: 32358310, title: 'tsuki no koibumi', artist: 'Laura Shigihara / C418', album: 'one', duration: 307031, cover: '/music/covers/3.jpg' },
    { id: 399367351, title: 'Tsuki No Koibumi 2', artist: 'C418 / Laura Shigihara', album: '148', duration: 399977, cover: '/music/covers/4.jpg' },
    { id: 430297457, title: 'Sweden (Caution & Crisis Remix)', artist: 'Caution & Crisis / C418', album: 'Sweden (Remix)', duration: 316418, cover: '/music/covers/5.jpg' },
    { id: 1336871892, title: 'Boss', artist: 'C418', album: '最新热歌慢摇122', duration: 344189, cover: '/music/covers/6.jpg' },
  ];

  const FALLBACK_COVER = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#0d131b"/><circle cx="150" cy="150" r="86" fill="none" stroke="#d8b26b" stroke-opacity=".5" stroke-width="2"/><circle cx="150" cy="150" r="10" fill="#d8b26b" fill-opacity=".7"/><text x="150" y="268" text-anchor="middle" fill="#7c8492" font-family="serif" font-size="16">BAILUZHOU</text></svg>'
  );

  const FALLBACK_AVATAR = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#1a222d"/><circle cx="40" cy="32" r="14" fill="#d8b26b" fill-opacity=".65"/><path d="M14 74c4-16 14-24 26-24s22 8 26 24" fill="#d8b26b" fill-opacity=".4"/></svg>'
  );

  let queue = DEMO.slice();
  let current = null;
  let currentIndex = 0;
  let lastVolume = 0.8;
  let searchSeq = 0;
  let searchTimer = 0;
  let searchAbort = null;
  let queueTitle = '今日唱片';
  let quietPauseUntil = 0;
  let composing = false;

  let platformUser = null;
  let qrKey = '';
  let qrTimer = 0;
  let qrLibPromise = null;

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

  const audioSrc = (id) => '/api/music/audio?id=' + encodeURIComponent(id);

  const loadSource = (id) => {
    // 切歌会触发一次 pause，别让它把“正在播放/需要登录”的提示覆盖掉
    quietPauseUntil = Date.now() + 600;
    audio.src = audioSrc(id);
    audio.load();
  };

  const setHint = (text, warn) => {
    hint.textContent = text;
    hint.classList.toggle('is-warn', !!warn);
  };

  const setPanelTitle = (text) => {
    queueTitle = text;
    if (lyricsPanel.hidden) panelTitle.textContent = text;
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
      setHint(platformUser ? '正在播放 · 使用你的网易云会话' : '正在播放 · 来自网易云公开曲库');
    }
  };

  const syncActive = () => {
    const id = current ? current.id : null;
    list.querySelectorAll('.track-row').forEach((row) => {
      row.classList.toggle('is-active', Number(row.dataset.id) === id);
    });
    list.querySelectorAll('[data-track-id]').forEach((node) => {
      node.classList.toggle('is-active', Number(node.dataset.trackId) === id);
    });
  };

  const paintSeek = () => {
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
    titleEl.textContent = track.title;
    artistEl.textContent = track.artist || '未知艺术家';
    sourceEl.textContent = '网易云 · ' + (track.album || '公开曲库');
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

    if (track.fee > 0) {
      setHint(platformUser ? 'VIP 曲目 · 已用你的网易云会话尝试播放' : 'VIP 曲目需要先登录网易云账号 · 点右上角「平台接入」', !platformUser);
    } else {
      setHint('轻触播放 · 这首来自网易云公开曲库');
    }
    if (autoplay) playAudio();
  };

  const playAudio = async () => {
    if (!current) return;
    if (current.fee > 0 && !platformUser) {
      setHint('VIP 曲目需要先登录网易云账号 · 点右上角「平台接入」', true);
      document.body.classList.remove('is-playing');
      return;
    }
    try {
      ensureAudioGraph();
      const playPromise = audio.play();
      if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      await playPromise;
    } catch (err) {
      document.body.classList.remove('is-playing');
      if (current.fee > 0) {
        setHint(platformUser ? '这首 VIP 曲目暂时没有可用音源，换一首试试' : 'VIP 曲目需要先登录网易云账号', true);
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

  const step = (delta) => {
    if (!queue.length) return;
    let index = current ? queue.findIndex((t) => t.id === current.id) : -1;
    if (index < 0) index = currentIndex;
    index = (index + delta + queue.length) % queue.length;
    const wasPlaying = !audio.paused;
    setTrack(index, wasPlaying);
  };

  /* ---------- 列表渲染 ---------- */
  const buildRow = (track, index) => {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = 'track-row';
    row.dataset.id = String(track.id);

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

    const end = document.createElement('span');
    end.className = 'track-dur';
    if (track.fee > 0) {
      end.classList.add('is-vip');
      end.textContent = 'VIP';
      end.title = 'VIP 曲目需要登录网易云账号';
    } else {
      end.textContent = fmt(track.duration);
    }

    const bars = document.createElement('span');
    bars.className = 'track-bars';
    bars.setAttribute('aria-hidden', 'true');
    bars.innerHTML = '<i></i><i></i><i></i>';

    row.append(num, art, text, end, bars);
    row.addEventListener('click', () => {
      if (current && current.id === track.id) {
        togglePlay();
        return;
      }
      setTrack(index, true);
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
    panelEmpty.hidden = queue.length > 0;
    if (!queue.length) {
      panelEmpty.querySelector('p').textContent = '没有找到相关曲目，换个关键词试试。';
    }
    syncActive();
  };

  const showDemo = () => {
    searchSeq += 1;
    queue = DEMO.slice();
    setPanelTitle('今日唱片');
    sourceChip.innerHTML = '<i aria-hidden="true"></i>网易云';
    backBtn.hidden = true;
    panelEmpty.hidden = true;
    searchShell.classList.remove('is-loading');
    renderQueue();
    switchPanelTab('queue');
    searchClear.hidden = !searchInput.value;
  };

  /* ---------- 搜索 ---------- */
  const renderSearchLoading = () => {
    const frag = document.createDocumentFragment();
    for (let i = 0; i < 5; i += 1) {
      const row = document.createElement('div');
      row.className = 'track-row is-skeleton';
      row.innerHTML = '<span class="track-index">--</span><span class="sk sk-cover"></span><span class="track-text"><span class="sk sk-line"></span><span class="sk sk-line short"></span></span><span class="track-dur">--:--</span>';
      frag.appendChild(row);
    }
    list.replaceChildren(frag);
    panelEmpty.hidden = true;
  };

  const renderSearchResults = (songs, q, upstream) => {
    queue = songs.map((s) => ({
      id: s.id,
      title: s.name,
      artist: s.artist,
      album: s.album,
      duration: s.duration,
      fee: s.fee || 0,
      cover: s.cover,
    }));
    const label = q.length > 12 ? '搜索 · ' + q.slice(0, 12) + '…' : '搜索 · ' + q;
    setPanelTitle(label);
    sourceChip.innerHTML = '<i aria-hidden="true"></i>网易云 · 搜索';
    backBtn.hidden = false;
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
        const vipCount = songs.filter((s) => Number(s.fee) > 0).length;
        if (vipCount === songs.length) {
          setHint('找到 ' + songs.length + ' 首 VIP 曲目 · 登录网易云后可尝试播放', true);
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

  /* ---------- 播放控制 ---------- */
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

  seekBar.addEventListener('click', (e) => {
    const duration = audio.duration || 0;
    if (!duration) return;
    const rect = seekBar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    paintSeek();
    paintLyrics(audio.currentTime * 1000, true);
  });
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
    paintLyrics(audio.currentTime * 1000);
  });
  audio.addEventListener('loadedmetadata', paintSeek);
  audio.addEventListener('ended', () => {
    step(1);
    playAudio();
  });
  audio.addEventListener('waiting', () => setHint('缓冲中…'));
  audio.addEventListener('error', () => {
    document.body.classList.remove('is-playing');
    stopSpectrum();
    if (current && current.fee > 0 && !platformUser) {
      setHint('VIP 曲目需要先登录网易云账号 · 点右上角「平台接入」', true);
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

  /* ---------- 真实频谱 ---------- */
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
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      sourceNode.connect(analyser);
      analyser.connect(audioCtx.destination);
      spectrum.classList.remove('is-fallback');
      return true;
    } catch (e) {
      audioCtx = null;
      analyser = null;
      sourceNode = null;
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
      const idx = Math.min(freqData.length - 1, Math.max(1, Math.round(1 + Math.pow(t, 1.4) * (freqData.length - 10))));
      const v = freqData[idx] / 255;
      const h = Math.max(3, Math.round(Math.pow(v, 1.25) * 38));
      spectrumBars[i].style.height = h + 'px';
      spectrumBars[i].style.opacity = String((0.35 + v * 0.65).toFixed(2));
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
    const lines = Array.from(main.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([t, text]) => {
        let tr = '';
        for (let i = 0; i < trans.length; i += 1) {
          if (Math.abs(trans[i][0] - t) < 350) { tr = trans[i][1]; break; }
        }
        return { t, text, tr };
      });
    return lines;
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
        const target = nodes[idx].offsetTop - lyricsScroll.clientHeight / 2 + nodes[idx].offsetHeight / 2;
        lyricsScroll.scrollTo({ top: Math.max(0, target), behavior: force ? 'auto' : 'smooth' });
      }
    } else {
      nowLyric.textContent = '前奏…';
      nowLyric.classList.remove('has-line');
    }
  }

  /* ---------- 面板切换 ---------- */
  function switchPanelTab(name, opts) {
    const isLyrics = name === 'lyrics';
    tabQueue.classList.toggle('is-active', !isLyrics);
    tabLyrics.classList.toggle('is-active', isLyrics);
    tabQueue.setAttribute('aria-selected', String(!isLyrics));
    tabLyrics.setAttribute('aria-selected', String(isLyrics));
    list.hidden = isLyrics;
    lyricsPanel.hidden = !isLyrics;

    if (isLyrics) {
      panelTitle.textContent = current ? '歌词 · ' + current.title : '歌词';
      paintLyrics(audio.currentTime * 1000, true);
      if (opts && opts.scroll) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      panelTitle.textContent = queueTitle;
    }
  }

  tabQueue.addEventListener('click', () => switchPanelTab('queue'));
  tabLyrics.addEventListener('click', () => switchPanelTab('lyrics'));
  openLyricsBtn.addEventListener('click', () => {
    switchPanelTab('lyrics', { scroll: window.innerWidth <= 980 });
    tabLyrics.focus({ preventScroll: true });
  });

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
      closeQr();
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

  const stopQr = () => {
    clearTimeout(qrTimer);
    qrTimer = 0;
    qrKey = '';
  };

  const closeQr = () => {
    stopQr();
    qrPanel.hidden = true;
    qrBox.replaceChildren();
    qrRefresh.hidden = true;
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
      const data = await fetchJson('/api/music/auth/netease/qr-status?key=' + encodeURIComponent(key));
      if (qrKey !== key) return;

      if (data.status === 'ok') {
        setPlatformUser(data.user);
        setHint('网易云已登录 · 凭证保存在服务端');
        if (current && current.fee > 0) {
          const wasPlaying = !audio.paused;
          audio.pause();
          loadSource(current.id);
          if (wasPlaying) playAudio();
        }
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
        qrStatus.textContent = '登录没有完成，刷新二维码再试。';
        qrRefresh.hidden = false;
        qrKey = '';
        return;
      } else {
        qrStatus.textContent = '等待扫码…';
      }
      qrTimer = window.setTimeout(pollQr, 2200);
    } catch (e) {
      if (qrKey !== key) return;
      qrTimer = window.setTimeout(pollQr, 3200);
    }
  };

  const startQr = async () => {
    stopQr();
    qrPanel.hidden = false;
    qrBox.replaceChildren();
    qrStatus.textContent = '正在生成二维码…';
    qrRefresh.hidden = true;
    try {
      const results = await Promise.all([
        fetchJson('/api/music/auth/netease/qr', { method: 'POST' }),
        loadQrLib(),
      ]);
      const data = results[0];
      if (!data || !data.key || !data.url) throw new Error('no_key');
      qrKey = data.key;
      renderQr(data.url);
      qrStatus.textContent = '打开网易云音乐 App，扫一扫登录';
      qrTimer = window.setTimeout(pollQr, 1800);
    } catch (e) {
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
    setPlatformUser(null);
    setHint('已退出网易云 · 服务端凭证已清除');
  };

  const openPlatform = () => {
    platformModal.hidden = false;
    document.body.style.overflow = 'hidden';
    const close = platformModal.querySelector('.platform-close');
    if (close) close.focus();
    refreshPlatformSession();
    loadQrLib().catch(() => {});
  };

  const closePlatform = () => {
    platformModal.hidden = true;
    document.body.style.overflow = '';
    closeQr();
  };

  [platformBtn, $('#platformFoot')].forEach((btn) => {
    if (btn) btn.addEventListener('click', openPlatform);
  });
  neteaseLoginBtn.addEventListener('click', startQr);
  qrRefresh.addEventListener('click', startQr);
  neteaseLogout.addEventListener('click', logoutPlatform);
  platformModal.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closePlatform));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !platformModal.hidden) closePlatform();
  });

  /* ---------- 初始化 ---------- */
  let savedVolume = 0.8;
  try {
    const raw = parseFloat(localStorage.getItem('bz:music:volume'));
    if (Number.isFinite(raw)) savedVolume = Math.max(0, Math.min(1, raw));
  } catch (e) { /* 隐私模式 */ }
  setVolume(savedVolume, true);

  renderQueue();
  if (queue.length) setTrack(0, false);
  paintSeek();
  window.setTimeout(refreshPlatformSession, 1200);
})();
