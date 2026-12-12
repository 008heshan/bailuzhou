/* ============================================================
   白鹭洲 · 真实天气
   先定位（浏览器坐标 → 反查地名），拿不到就用 IP 猜一个城市，
   再按坐标取实时天气（Open-Meteo，无需密钥），映射成页面上的
   雨、雪、雾、雷；取不到就安静退出，不挡任何内容。
   投影页把粒子画进舞台，其余页面盖一层很淡的全屏天气。
   ============================================================ */
(() => {
  'use strict';

  const DEFAULT_SPOT = { lat: 24.479, lon: 118.089, place: '厦门' }; // 定位拿不到时的兜底
  const CACHE_KEY = 'bz:weather:v4';
  const GEO_KEY = 'bz:weather:spot:v4';
  const MUTE_KEY = 'bz:weather:mute';
  const CACHE_MS = 15 * 60 * 1000;
  const GEO_MS = 60 * 60 * 1000;     // 坐标一小时重新定一次，不用每开一页都问
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const DESC = {
    clear: '晴', partly: '少云', cloudy: '阴', fog: '雾',
    drizzle: '小雨', rain: '雨', snow: '雪', thunder: '雷雨',
  };
  const ICON = {
    clear: '<circle cx="12" cy="12" r="4.2"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4"/>',
    partly: '<circle cx="8.2" cy="9" r="3.2"/><path d="M8.2 4.2v1.4M3.4 9h1.4M5 5.8l1 1"/><path d="M9 18h8.2a3 3 0 000-6 4.4 4.4 0 00-8.3-1.2A3.4 3.4 0 009 18Z"/>',
    cloudy: '<path d="M7.2 18h9.4a3.4 3.4 0 000-6.8 5 5 0 00-9.5-1.4A3.6 3.6 0 007.2 18Z"/>',
    fog: '<path d="M4 9h16M6 13h12M4 17h10"/>',
    drizzle: '<path d="M7 15h9.4a3.4 3.4 0 000-6.8 5 5 0 00-9.5-1.4A3.6 3.6 0 007 15Z"/><path d="M8 18.4l-.6 1.6M12 18.4l-.6 1.6M16 18.4l-.6 1.6"/>',
    rain: '<path d="M7 14h9.4a3.4 3.4 0 000-6.8 5 5 0 00-9.5-1.4A3.6 3.6 0 007 14Z"/><path d="M8.4 17l-1 3M12.4 17l-1 3M16.4 17l-1 3"/>',
    snow: '<path d="M7 14h9.4a3.4 3.4 0 000-6.8 5 5 0 00-9.5-1.4A3.6 3.6 0 007 14Z"/><path d="M8.6 17.4v.1M12.2 18.6v.1M15.8 17.2v.1M10.4 19.6v.1M14 19.8v.1"/>',
    thunder: '<path d="M7 13.6h9.4a3.4 3.4 0 000-6.8 5 5 0 00-9.5-1.4A3.6 3.6 0 007 13.6Z"/><path d="M12.6 16l-2.2 3.4h2.4L11.4 22l3.4-4h-2.4l1.2-2"/>',
  };

  const state = {
    kind: 'clear', code: 0, temp: null, wind: 0,
    precip: 0, isDay: true, ts: 0, source: 'none', place: '',
  };

  const endpointFor = (spot) => 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=' + spot.lat.toFixed(4) + '&longitude=' + spot.lon.toFixed(4)
    + '&current=temperature_2m,weather_code,is_day,wind_speed_10m,precipitation'
    + '&timezone=auto';

  /* ---------- 定位 ----------
     顺序：本地缓存的坐标 → 浏览器定位 → IP 粗定位 → 厦门兜底。
     浏览器定位只在坐标过期后问一次，不会每开一页都弹权限框。 */

  const readSpot = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(GEO_KEY) || 'null');
      if (!raw || typeof raw.lat !== 'number' || typeof raw.lon !== 'number') return null;
      return raw;
    } catch (e) { return null; }
  };
  const writeSpot = (spot) => {
    try { localStorage.setItem(GEO_KEY, JSON.stringify(spot)); } catch (e) { /* 隐私模式 */ }
  };

  const geoDenied = async () => {
    try {
      if (!navigator.permissions || !navigator.permissions.query) return false;
      const p = await navigator.permissions.query({ name: 'geolocation' });
      return p.state === 'denied';
    } catch (e) { return false; }
  };

  const askBrowser = () => new Promise((resolve) => {
    if (!navigator.geolocation) { resolve(null); return; }
    let settled = false;
    const finish = (v) => { if (!settled) { settled = true; resolve(v); } };
    const timer = setTimeout(() => finish(null), 10000);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        clearTimeout(timer);
        finish({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => { clearTimeout(timer); finish(null); },
      { enableHighAccuracy: false, timeout: 9000, maximumAge: 15 * 60 * 1000 }
    );
  });

  const hasCjk = (s) => /[\u4e00-\u9fa5]/.test(String(s || ''));

  /* 有的接口只给英文名，借 Open-Meteo 的地理编码再翻一次中文 */
  const localize = async (name) => {
    if (!name) return '';
    if (hasCjk(name)) return String(name).slice(0, 14);
    try {
      const res = await fetch(
        'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(name)
          + '&count=1&language=zh&format=json',
        { cache: 'force-cache' }
      );
      if (res.ok) {
        const j = await res.json();
        const r = j && j.results && j.results[0];
        if (r && r.name && hasCjk(r.name)) return String(r.name).slice(0, 14);
      }
    } catch (e) { /* 保留原名 */ }
    return String(name).slice(0, 14);
  };

  /* 反查地名：先 OSM（带 accept-language，中文名最准），再 BigDataCloud */
  const placeOf = async (lat, lon) => {    try {
      const res = await fetch(
        'https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=10&accept-language=zh-CN'
          + '&lat=' + lat + '&lon=' + lon,
        { cache: 'force-cache' }
      );
      if (res.ok) {
        const j = await res.json();
        const a = (j && j.address) || {};
        const name = a.city || a.town || a.county || a.state || a.village || '';
        if (name) return String(name).slice(0, 14);
      }
    } catch (e) { /* 换下一个 */ }
    try {
      const res = await fetch(
        'https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=' + lat
          + '&longitude=' + lon + '&localityLanguage=zh-Hans',
        { cache: 'force-cache' }
      );
      if (res.ok) {
        const j = await res.json();
        const name = j.city || j.locality || j.principalSubdivision || j.countryName || '';
        if (name) return String(name).slice(0, 14);
      }
    } catch (e) { /* 没有就算了 */ }
    return '';
  };

  /* 不给定位权限的话，用 IP 猜一个城市，至少不是别的半球 */
  const askIp = async () => {
    try {
      const res = await fetch('https://ipwho.is/', { cache: 'no-store' });
      if (res.ok) {
        const j = await res.json();
        if (j && j.success !== false && typeof j.latitude === 'number') {
          return { lat: j.latitude, lon: j.longitude, place: j.city || j.region || '' };
        }
      }
    } catch (e) { /* 换下一个 */ }
    try {
      const res = await fetch('https://ipapi.co/json/', { cache: 'no-store' });
      if (res.ok) {
        const j = await res.json();
        if (typeof j.latitude === 'number' && typeof j.longitude === 'number') {
          return { lat: j.latitude, lon: j.longitude, place: j.city || j.region || '' };
        }
      }
    } catch (e) { /* 放弃 */ }
    return null;
  };

  const resolveSpotNow = async () => {
    const cached = readSpot();
    if (cached && Date.now() - (cached.ts || 0) < GEO_MS) return cached;

    if (!(await geoDenied())) {
      const pos = await askBrowser();
      if (pos) {
        const place = await localize(await placeOf(pos.lat, pos.lon));
        const spot = { lat: pos.lat, lon: pos.lon, place, src: 'geo', ts: Date.now() };
        writeSpot(spot);
        return spot;
      }
    }

    const ip = await askIp();
    if (ip) {
      // IP 接口给的城市常是英文，按坐标再反查一次中文名
      const local = await placeOf(ip.lat, ip.lon);
      const place = await localize(local || ip.place);
      const spot = { lat: ip.lat, lon: ip.lon, place, src: 'ip', ts: Date.now() };
      writeSpot(spot);
      return spot;
    }
    if (cached) return cached;
    return { lat: DEFAULT_SPOT.lat, lon: DEFAULT_SPOT.lon, place: DEFAULT_SPOT.place, src: 'default', ts: Date.now() };
  };

  // 同一时刻只定一次位：缓存过期时 boot 和 load 可能同时要坐标
  let spotTask = null;
  const resolveSpot = () => {
    if (!spotTask) {
      spotTask = resolveSpotNow().finally(() => { spotTask = null; });
    }
    return spotTask;
  };

  const kindOf = (code) => {
    if (code === 0) return 'clear';
    if (code <= 2) return 'partly';
    if (code === 3) return 'cloudy';
    if (code === 45 || code === 48) return 'fog';
    if (code >= 51 && code <= 57) return 'drizzle';
    if (code >= 61 && code <= 67) return 'rain';
    if (code >= 71 && code <= 77) return 'snow';
    if (code >= 80 && code <= 82) return 'rain';
    if (code === 85 || code === 86) return 'snow';
    if (code >= 95) return 'thunder';
    return 'cloudy';
  };

  const readCache = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || 'null');
      if (!raw || typeof raw.ts !== 'number') return null;
      return raw;
    } catch (e) { return null; }
  };
  const writeCache = (data) => {
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(data)); } catch (e) { /* 隐私模式 */ }
  };

  const apply = (data) => {
    if (!data) return;
    state.kind = data.kind;
    state.code = data.code;
    state.temp = data.temp;
    state.wind = data.wind;
    state.precip = data.precip;
    state.isDay = data.isDay !== false;
    state.ts = data.ts;
    state.source = data.source || 'live';
    state.place = data.place || state.place || '';
    document.documentElement.dataset.weather = state.kind;
    document.dispatchEvent(new CustomEvent('bz:weather', { detail: state }));
    paintChip();
    sync();
  };

  /* ---------- 天气条 ---------- */
  let chip = null;
  let chipText = null;
  let chipsMuted = false;
  try { chipsMuted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { /* 忽略 */ }

  const paintChip = () => {
    if (!chip) return;
    if (state.temp == null) { chip.hidden = true; return; }
    chip.hidden = false;
    const icon = ICON[state.kind] || ICON.cloudy;
    chip.querySelector('.bz-weather-ico').innerHTML =
      '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor"'
      + ' stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
      + icon + '</svg>';
    const temp = Math.round(Number(state.temp));
    const label = String(state.place || '').replace(/市$/, '');
    const place = placeEl();
    if (place) {
      place.textContent = label;
      place.hidden = !label;
    }
    chipText.textContent = temp + '° ' + (DESC[state.kind] || '天气');
    chip.classList.toggle('is-muted', effectsOff());
    chip.setAttribute('aria-pressed', String(!effectsOff()));
    chip.title = (label ? label + ' · ' : '')
      + temp + '° ' + (DESC[state.kind] || '天气')
      + (state.source === 'geo' ? '（按定位）' : state.source === 'ip' ? '（按网络位置）' : '')
      + '。点一下可以关掉页面里的天气效果';
  };

  const placeEl = () => (chip ? chip.querySelector('.bz-weather-place') : null);

  const buildChip = () => {
    chip = document.createElement('button');
    chip.className = 'bz-weather-chip';
    chip.type = 'button';
    chip.hidden = true;
    chip.innerHTML = '<span class="bz-weather-ico"></span>'
      + '<span class="bz-weather-place" hidden></span>'
      + '<span class="bz-weather-text"></span>'
      + '<span class="bz-weather-from">实时</span>';
    chipText = chip.querySelector('.bz-weather-text');
    chip.title = '这行数字是白鹭洲当地的实时天气；点一下可以关掉页面里的天气效果';
    chip.addEventListener('click', () => {
      const next = !effectsOff();
      try { localStorage.setItem(MUTE_KEY, next ? '1' : '0'); } catch (e) { /* 忽略 */ }
      paintChip();
      sync();
    });
    document.body.appendChild(chip);
    paintChip();
  };

  const effectsOff = () => {
    if (chipsMuted) return true;
    if (state.kind === 'clear' || state.kind === 'partly' || state.kind === 'cloudy') return true;
    return false;
  };

  /* ---------- 粒子层 ---------- */
  let canvas = null;
  let ctx = null;
  let dpr = 1;
  let w = 0;
  let h = 0;
  let layerInStage = false;
  let raf = 0;
  let last = 0;
  let parts = [];
  let flashes = [];
  let flashAt = 0;
  let nextFlash = 0;

  const layerHost = () => {
    const stage = document.getElementById('projStage');
    return stage || null;
  };

  const buildLayer = () => {
    const host = layerHost();
    layerInStage = !!host;
    canvas = document.createElement('canvas');
    canvas.className = 'bz-weather' + (layerInStage ? ' is-inline' : '');
    canvas.setAttribute('aria-hidden', 'true');
    (host || document.body).appendChild(canvas);
    ctx = canvas.getContext('2d');
    measure();
    window.addEventListener('resize', measure);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else sync();
    });
  };

  const measure = () => {
    if (!canvas) return;
    const rect = layerInStage && canvas.parentElement
      ? canvas.parentElement.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };
    w = Math.max(1, Math.round(rect.width));
    h = Math.max(1, Math.round(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  };

  const rand = (a, b) => a + Math.random() * (b - a);

  const seed = () => {
    const kind = state.kind;
    const density = w * h > 1400000 ? 1.2 : 1;
    parts = [];
    flashes = [];
    if (kind === 'rain' || kind === 'thunder' || kind === 'drizzle') {
      const heavy = kind === 'rain' || kind === 'thunder';
      const count = Math.round((heavy ? 110 : 60) * density);
      for (let i = 0; i < count; i += 1) {
        parts.push({
          x: rand(-40, w + 40),
          y: rand(-h, h),
          len: heavy ? rand(12, 24) : rand(6, 12),
          v: heavy ? rand(680, 1150) : rand(420, 640),
          o: heavy ? rand(0.16, 0.4) : rand(0.12, 0.26),
        });
      }
    } else if (kind === 'snow') {
      const count = Math.round(90 * density);
      for (let i = 0; i < count; i += 1) {
        parts.push({
          x: rand(0, w), y: rand(0, h),
          r: rand(0.8, 2.2), v: rand(26, 70),
          sway: rand(0.4, 1.4), phase: rand(0, Math.PI * 2),
          o: rand(0.3, 0.7),
        });
      }
    } else if (kind === 'fog') {
      for (let i = 0; i < 5; i += 1) {
        parts.push({
          x: rand(-w * 0.2, w), y: rand(h * 0.15, h * 0.95),
          r: rand(Math.min(w, 520) * 0.5, Math.min(w, 520)),
          v: rand(4, 12), o: rand(0.05, 0.11),
        });
      }
    }
    nextFlash = performance.now() + rand(4000, 9000);
  };

  const drawRain = (dt) => {
    const wind = Math.max(-1, Math.min(1, (state.wind || 0) / 60));
    const tilt = wind * 0.42;
    ctx.lineCap = 'round';
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      p.y += p.v * dt;
      p.x += p.v * dt * tilt;
      if (p.y - p.len > h) { p.y = rand(-80, -10); p.x = rand(-60, w + 60); }
      if (p.x < -80) p.x = w + 60;
      if (p.x > w + 80) p.x = -60;
      ctx.strokeStyle = 'rgba(96, 128, 168, ' + p.o + ')';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.len * tilt, p.y - p.len);
      ctx.stroke();
    }
  };

  const drawSnow = (dt, now) => {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      p.y += p.v * dt;
      p.x += Math.sin(now / 900 + p.phase) * p.sway * dt * 12;
      if (p.y - p.r > h) { p.y = -6; p.x = rand(0, w); }
      if (p.x < -10) p.x = w + 8;
      if (p.x > w + 10) p.x = -8;
      ctx.globalAlpha = p.o;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const drawFog = (dt) => {
    for (let i = 0; i < parts.length; i += 1) {
      const p = parts[i];
      p.x += p.v * dt;
      if (p.x - p.r > w) p.x = -p.r;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      g.addColorStop(0, 'rgba(236, 240, 246, ' + p.o + ')');
      g.addColorStop(1, 'rgba(236, 240, 246, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }
  };

  const drawFlash = (now) => {
    if (state.kind !== 'thunder') return;
    if (now > nextFlash) {
      flashAt = now;
      nextFlash = now + rand(5000, 13000);
    }
    const age = now - flashAt;
    if (age > 0 && age < 460) {
      const a = age < 90 ? (age / 90) * 0.32 : (1 - (age - 90) / 370) * 0.32;
      ctx.fillStyle = 'rgba(255, 255, 255, ' + Math.max(0, a) + ')';
      ctx.fillRect(0, 0, w, h);
    }
  };

  const frame = (now) => {
    raf = 0;
    if (!ctx) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016;
    last = now;
    ctx.clearRect(0, 0, w, h);
    if (state.kind === 'rain' || state.kind === 'drizzle' || state.kind === 'thunder') drawRain(dt);
    else if (state.kind === 'snow') drawSnow(dt, now);
    else if (state.kind === 'fog') drawFog(dt);
    drawFlash(now);
    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (raf || reduceMotion) return;
    last = 0;
    raf = requestAnimationFrame(frame);
  };
  const stop = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  };

  const sync = () => {
    if (!canvas) return;
    const off = effectsOff();
    canvas.classList.toggle('is-off', off);
    document.documentElement.dataset.weatherMuted = off ? '1' : '0';
    if (off) { stop(); return; }
    seed();
    start();
  };

  /* ---------- 取数 ---------- */
  const fetchLive = async (spot) => {
    if (!window.fetch) return null;
    const ac = window.AbortController ? new AbortController() : null;
    const timer = ac ? setTimeout(() => ac.abort(), 6000) : 0;
    try {
      const res = await fetch(endpointFor(spot || DEFAULT_SPOT), { signal: ac ? ac.signal : undefined, cache: 'no-store' });
      if (!res.ok) return null;
      const json = await res.json();
      const cur = json && json.current;
      if (!cur || typeof cur.weather_code !== 'number') return null;
      return {
        ts: Date.now(),
        code: cur.weather_code,
        kind: kindOf(cur.weather_code),
        temp: typeof cur.temperature_2m === 'number' ? cur.temperature_2m : null,
        wind: typeof cur.wind_speed_10m === 'number' ? cur.wind_speed_10m : 0,
        precip: typeof cur.precipitation === 'number' ? cur.precipitation : 0,
        isDay: cur.is_day !== 0,
        source: 'live',
      };
    } catch (e) {
      return null;
    } finally {
      if (timer) clearTimeout(timer);
    }
  };

  const forced = (() => {
    try {
      const q = new URLSearchParams(location.search).get('weather');
      if (q && DESC[q]) {
        return { kind: q, code: 0, temp: 22, wind: 12, precip: 1, isDay: true, ts: Date.now(), source: 'demo' };
      }
    } catch (e) { /* 忽略 */ }
    return null;
  })();

  const load = async (hadCache) => {
    const spot = await resolveSpot();
    if (spot.place) state.place = spot.place;
    const live = await fetchLive(spot);
    if (!live) {
      if (!hadCache) { state.source = 'none'; paintChip(); }
      return;
    }
    live.place = spot.place || '';
    live.source = spot.src || 'live';
    writeCache(live);
    apply(live);
  };

  const boot = () => {
    if (document.querySelector('.bz-weather-chip')) return;
    buildChip();
    buildLayer();

    if (forced) { apply(forced); return; }

    // 先用上次记下的地区名，避免定位回来之前显示成别的地方
    const cachedSpot = readSpot();
    if (cachedSpot && cachedSpot.place) state.place = cachedSpot.place;

    const cached = readCache();
    if (cached && Date.now() - cached.ts < CACHE_MS) {
      apply(cached);
      // 坐标过期的话后台再定一次，页面不用等
      resolveSpot().then((spot) => {
        if (spot && spot.place && spot.place !== state.place) {
          state.place = spot.place;
          paintChip();
          fetchLive(spot).then((live) => {
            if (!live) return;
            live.place = spot.place;
            live.source = spot.src || 'live';
            writeCache(live);
            apply(live);
          });
        }
      });
      return;
    }
    if (cached) apply(cached);
    load(!!cached);
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();

  window.BZWeather = {
    state,
    spot: () => readSpot(),
    refresh: async () => {
      const spot = await resolveSpot();
      if (spot.place) state.place = spot.place;
      const live = await fetchLive(spot);
      if (live) {
        live.place = spot.place || '';
        live.source = spot.src || 'live';
        writeCache(live);
        apply(live);
      }
      return live;
    },
    relocate: async () => {
      try { localStorage.removeItem(GEO_KEY); } catch (e) { /* 忽略 */ }
      return window.BZWeather.refresh();
    },
    force: (kind) => {
      if (!DESC[kind]) return;
      apply({ kind, code: 0, temp: state.temp == null ? 22 : state.temp, wind: state.wind, precip: 1, isDay: true, ts: Date.now(), source: 'demo' });
    },
  };
})();
