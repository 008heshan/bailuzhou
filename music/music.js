/* ============================================================
   白鹭洲 · 音乐副站
   公开曲库搜索 + 免费曲目试听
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
  const vinylBtn = $('#vinylBtn');
  const hint = $('#deckHint');
  const list = $('#trackList');
  const panelTitle = $('#panelTitle');
  const panelEmpty = $('#panelEmpty');
  const backBtn = $('#backBtn');
  const sourceChip = $('#sourceChip');
  const searchForm = $('#searchForm');
  const searchInput = $('#searchInput');
  const searchClear = $('#searchClear');
  const platformModal = $('#platformModal');

  const DEMO = [
    { id: 444323757, title: '我想（正式版）', artist: '法老 / 泠风', album: '东海岸', duration: 253897, cover: '/music/covers/1.jpg' },
    { id: 1325182498, title: 'stranger_think', artist: 'C418', album: '2 years of failure', duration: 247857, cover: '/music/covers/2.jpg' },
    { id: 32358310, title: 'tsuki no koibumi', artist: 'Laura Shigihara / C418', album: 'one', duration: 307031, cover: '/music/covers/3.jpg' },
    { id: 399367351, title: 'Tsuki No Koibumi 2', artist: 'C418 / Laura Shigihara', album: '148', duration: 399977, cover: '/music/covers/4.jpg' },
    { id: 430297457, title: 'Sweden (Caution & Crisis Remix)', artist: 'Caution & Crisis / C418', album: 'Sweden (Remix)', duration: 316418, cover: '/music/covers/5.jpg' },
    { id: 1336871892, title: 'Boss', artist: 'C418', album: '最新热歌慢摇122', duration: 344189, cover: '/music/covers/6.jpg' },
  ];

  const FALLBACK_COVER = 'data:image/svg+xml,' + encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#0d131b"/><circle cx="150" cy="150" r="86" fill="none" stroke="#d8b26b" stroke-opacity=".5" stroke-width="2"/><circle cx="150" cy="150" r="10" fill="#d8b26b" fill-opacity=".7"/><text x="150" y="268" text-anchor="middle" fill="#5e6673" font-family="serif" font-size="16">BAILUZHOU</text></svg>'
  );

  let queue = DEMO.slice();
  let current = null;
  let lastVolume = 0.8;
  let playFailed = false;
  let searchAbort = null;
  let searchTimer = 0;
  let searching = false;

  const fmt = (ms) => {
    if (!Number.isFinite(ms) || ms < 0) return '00:00';
    const total = Math.floor(ms / 1000);
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  };

  const thumb = (url) => {
    if (!url) return '';
    if (/music\.126\.net/.test(url) && !/[?&]param=/.test(url)) {
      return url + (url.includes('?') ? '&' : '?') + 'param=200y200';
    }
    return url;
  };

  const setHint = (text, warn) => {
    hint.textContent = text;
    hint.classList.toggle('is-warn', !!warn);
  };

  const syncPlaying = () => {
    const playing = !audio.paused && !audio.ended;
    document.body.classList.toggle('is-playing', playing);
    playBtn.setAttribute('aria-label', playing ? '暂停' : '播放');
    if (playing) setHint('正在播放 · 来自网易云公开曲库');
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
    titleEl.textContent = track.title;
    artistEl.textContent = track.artist || '未知艺术家';
    sourceEl.textContent = '网易云 · ' + (track.album || '公开曲库');
    setCover(track.cover || FALLBACK_COVER);
    curEl.textContent = '00:00';
    durEl.textContent = fmt(track.duration);
    seekFill.style.width = '0%';
    seekBar.setAttribute('aria-valuenow', '0');
    playFailed = false;
    document.body.classList.remove('is-playing');
    audio.src = 'https://music.163.com/song/media/outer/url?id=' + track.id + '.mp3';
    syncActive();
    setHint('轻触播放 · 这首来自网易云公开曲库');
    if (autoplay) playAudio();
  };

  const playAudio = async () => {
    if (!current) return;
    if (current.fee > 0) {
      playFailed = true;
      setHint('VIP 曲目需要平台账号，公开曲库暂不支持', true);
      document.body.classList.remove('is-playing');
      return;
    }
    try {
      await audio.play();
    } catch (err) {
      playFailed = true;
      setHint('这首歌暂时不能播放，换一首试试', true);
      document.body.classList.remove('is-playing');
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
    if (index < 0) index = 0;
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
      end.title = 'VIP 曲目需要平台账号';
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
    queue = DEMO.slice();
    panelTitle.textContent = '今日唱片';
    sourceChip.innerHTML = '<i aria-hidden="true"></i>网易云';
    backBtn.hidden = true;
    panelEmpty.hidden = true;
    searchClear.hidden = !searchInput.value;
    renderQueue();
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

  const renderSearchResults = (songs, q) => {
    queue = songs.map((s) => ({
      id: s.id,
      title: s.name,
      artist: s.artist,
      album: s.album,
      duration: s.duration,
      fee: s.fee || 0,
      cover: s.cover,
    }));
    panelTitle.textContent = q.length > 12 ? '搜索 · ' + q.slice(0, 12) + '…' : '搜索 · ' + q;
    sourceChip.innerHTML = '<i aria-hidden="true"></i>网易云 · 搜索';
    backBtn.hidden = false;
    renderQueue();
    if (!queue.length) {
      panelEmpty.hidden = false;
      panelEmpty.querySelector('p').textContent = '没有找到「' + q + '」，换个关键词试试。';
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
    searching = true;
    panelTitle.textContent = '正在搜索…';
    sourceChip.innerHTML = '<i aria-hidden="true"></i>网易云 · 搜索';
    backBtn.hidden = false;
    renderSearchLoading();
    list.setAttribute('aria-busy', 'true');
    try {
      const res = await fetch('/api/music/search?q=' + encodeURIComponent(q), {
        signal: searchAbort.signal,
        headers: { Accept: 'application/json' },
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      if (!searching) return;
      renderSearchResults(Array.isArray(data.songs) ? data.songs : [], q);
      setHint('找到 ' + queue.length + ' 首公开曲目，轻触列表试听');
    } catch (err) {
      if (err.name === 'AbortError') return;
      queue = [];
      panelTitle.textContent = '搜索失败';
      renderQueue();
      panelEmpty.hidden = false;
      panelEmpty.querySelector('p').textContent = '网易云那边没有响应，稍后再试。';
      setHint('搜索没有接通，检查网络后再试', true);
    } finally {
      searching = false;
      list.removeAttribute('aria-busy');
    }
  };

  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    clearTimeout(searchTimer);
    runSearch();
  });
  searchInput.addEventListener('input', () => {
    searchClear.hidden = !searchInput.value;
    clearTimeout(searchTimer);
    const q = searchInput.value.trim();
    if (!q) {
      if (searchAbort) searchAbort.abort();
      showDemo();
      return;
    }
    searchTimer = window.setTimeout(runSearch, 480);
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
  muteBtn.addEventListener('click', () => {
    if (audio.volume > 0) {
      lastVolume = audio.volume;
      audio.volume = 0;
      document.body.classList.add('is-muted');
      muteBtn.setAttribute('aria-label', '取消静音');
    } else {
      audio.volume = lastVolume || 0.8;
      document.body.classList.remove('is-muted');
      muteBtn.setAttribute('aria-label', '静音');
    }
  });

  seekBar.addEventListener('click', (e) => {
    const duration = audio.duration || 0;
    if (!duration) return;
    const rect = seekBar.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * duration;
    paintSeek();
  });
  seekBar.addEventListener('keydown', (e) => {
    const duration = audio.duration || 0;
    if (!duration) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      audio.currentTime = Math.max(0, Math.min(duration, audio.currentTime + (e.key === 'ArrowRight' ? 5 : -5)));
      paintSeek();
    } else if (e.key === 'Home' || e.key === 'End') {
      e.preventDefault();
      audio.currentTime = e.key === 'Home' ? 0 : duration;
      paintSeek();
    }
  });

  audio.addEventListener('play', syncPlaying);
  audio.addEventListener('playing', () => {
    playFailed = false;
    syncPlaying();
  });
  audio.addEventListener('pause', () => {
    syncPlaying();
    if (playFailed) return;
    setHint('已暂停 · 轻触唱片继续');
  });
  audio.addEventListener('timeupdate', paintSeek);
  audio.addEventListener('loadedmetadata', paintSeek);
  audio.addEventListener('ended', () => {
    step(1);
    playAudio();
  });
  audio.addEventListener('waiting', () => setHint('缓冲中…', false));
  audio.addEventListener('error', () => {
    playFailed = true;
    setHint('这首歌暂时不能播放，换一首试试', true);
    document.body.classList.remove('is-playing');
    syncActive();
  });

  /* ---------- 平台说明 ---------- */
  const openPlatform = () => {
    platformModal.hidden = false;
    document.body.style.overflow = 'hidden';
    const close = platformModal.querySelector('.platform-close');
    if (close) close.focus();
  };
  const closePlatform = () => {
    platformModal.hidden = true;
    document.body.style.overflow = '';
  };
  [$('#platformBtn'), $('#platformFoot')].forEach((btn) => {
    if (btn) btn.addEventListener('click', openPlatform);
  });
  platformModal.querySelectorAll('[data-close]').forEach((el) => el.addEventListener('click', closePlatform));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !platformModal.hidden) closePlatform();
  });

  /* ---------- 频谱 ---------- */
  const spectrum = $('#spectrum');
  if (spectrum) {
    for (let i = 0; i < 28; i += 1) {
      const bar = document.createElement('i');
      bar.style.height = (18 + Math.random() * 82) + '%';
      bar.style.animationDelay = (-Math.random() * 1.2).toFixed(2) + 's';
      bar.style.animationDuration = (0.8 + Math.random() * 0.7).toFixed(2) + 's';
      spectrum.appendChild(bar);
    }
  }

  /* ---------- 初始化 ---------- */
  audio.volume = 0.8;
  renderQueue();
  if (queue.length) setTrack(0, false);
  paintSeek();
})();
