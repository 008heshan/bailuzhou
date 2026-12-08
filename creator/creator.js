/* ============================================================
   白鹭洲 · 创作者房间
   3D 皮肤用 skinview3d 渲染；加载失败时给出提示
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

  const stage = document.getElementById('skinStage');
  const canvas = document.getElementById('skinCanvas');
  if (!stage || !canvas) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const boot = () => {
    if (!window.skinview3d || !window.skinview3d.SkinViewer) {
      stage.classList.add('is-fallback');
      return;
    }

    const size = () => ({
      w: Math.max(1, Math.round(stage.clientWidth)),
      h: Math.max(1, Math.round(stage.clientHeight)),
    });

    let viewer = null;
    try {
      const box = size();
      viewer = new window.skinview3d.SkinViewer({
        canvas: canvas,
        width: box.w,
        height: box.h,
        skin: '/creator/skin.png',
        animation: reduce ? null : new window.skinview3d.IdleAnimation(),
        zoom: 0.84,
        fov: 42,
        enableControls: true,
      });
    } catch (err) {
      stage.classList.add('is-fallback');
      return;
    }

    viewer.globalLight.intensity = 3.8;
    viewer.cameraLight.intensity = 0.85;
    viewer.autoRotateSpeed = 0.32;
    if (!reduce) {
      window.setTimeout(() => { viewer.autoRotate = true; }, 4200);
    }
    viewer.controls.enableZoom = false;
    viewer.controls.enablePan = false;
    viewer.controls.rotateSpeed = 0.65;

    let raf = 0;
    const resize = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const box = size();
        viewer.setSize(box.w, box.h);
      });
    };

    window.addEventListener('resize', resize);
    if ('ResizeObserver' in window) {
      new ResizeObserver(resize).observe(stage);
    }
  };

  const bundle = (document.querySelector('meta[name="skin-bundle"]') || {}).content
    || '/assets/skinview3d.bundle.js';
  const loadBundle = () => new Promise((resolve, reject) => {
    if (window.skinview3d && window.skinview3d.SkinViewer) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = bundle;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('skinview3d-load-failed'));
    document.head.appendChild(script);
  });
  const start = () => {
    loadBundle().then(() => {
      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot, { once: true });
      } else {
        boot();
      }
    }).catch(() => stage.classList.add('is-fallback'));
  };
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        start();
      }
    }, { rootMargin: '160px' });
    observer.observe(stage);
  } else {
    start();
  }
})();

/* ============================================================
   黑胶播放器 + 同步歌词
   ============================================================ */
(() => {
  'use strict';

  const audio = document.getElementById('song');
  const btn = document.getElementById('vinylBtn');
  const track = document.getElementById('lyricsTrack');
  if (!audio || !btn || !track) return;

  const timeEl = document.getElementById('trackTime');
  const durEl = document.getElementById('trackDur');
  const progress = document.getElementById('trackProgress');
  const hint = document.getElementById('playerHint');
  const fallback = document.getElementById('playerFallback');
  const lyrics = Array.isArray(window.BZ_CREATOR_LYRICS) ? window.BZ_CREATOR_LYRICS : [];

  const fmt = (value) => {
    if (!Number.isFinite(value) || value < 0) return '00:00';
    const m = Math.floor(value / 60);
    const s = Math.floor(value % 60);
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  };

  const lines = [];
  track.innerHTML = '';
  lyrics.forEach((row) => {
    const p = document.createElement('p');
    p.className = 'lyric-line';
    p.textContent = row.text;
    track.appendChild(p);
    lines.push(p);
  });

  if (!lines.length) {
    const p = document.createElement('p');
    p.className = 'lyric-line is-active';
    p.textContent = '前奏';
    track.appendChild(p);
    lines.push(p);
  }

  let active = 0;

  const lineHeight = () => {
    if (!lines[0]) return 34;
    return lines[0].getBoundingClientRect().height || 34;
  };

  const place = (index, instant) => {
    const lh = lineHeight();
    if (instant) {
      track.style.transition = 'none';
      track.getBoundingClientRect();
    }
    track.style.transform = 'translateY(' + (-(index * lh + lh / 2)) + 'px)';
    lines.forEach((el, i) => el.classList.toggle('is-active', i === index));
    if (instant) {
      requestAnimationFrame(() => { track.style.transition = ''; });
    }
  };

  const indexAt = (time) => {
    let idx = 0;
    for (let i = 0; i < lyrics.length; i += 1) {
      if (time >= lyrics[i].t) idx = i;
      else break;
    }
    return idx;
  };

  const sync = () => {
    if (!lyrics.length) return;
    const idx = indexAt(audio.currentTime || 0);
    if (idx !== active) {
      const prev = active;
      active = idx;
      place(active, Math.abs(idx - prev) > 12);
    }
  };

  const paintTime = () => {
    const now = audio.currentTime || 0;
    if (timeEl) timeEl.textContent = fmt(now);
    if (progress && Number.isFinite(audio.duration) && audio.duration > 0) {
      progress.style.width = Math.min(100, (now / audio.duration) * 100) + '%';
    }
  };

  const setPlaying = (on) => {
    btn.classList.toggle('is-playing', on);
    document.body.classList.toggle('is-playing', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.setAttribute('aria-label', on ? '暂停《我想（正式版）》' : '播放《我想（正式版）》');
    if (hint) {
      hint.textContent = on
        ? '播放中 · 轻触唱片暂停 · 拖动皮肤可以转身'
        : '轻触唱片播放 / 暂停 · 拖动皮肤可以转身';
    }
  };

  const showFallback = () => {
    if (fallback) fallback.hidden = false;
    if (hint) hint.textContent = '音乐没加载出来，可以点下面的网易云链接';
    setPlaying(false);
  };

  /* 自动播放：浏览器允许就直接播，被拦截就等第一次交互 */
  let gestureArmed = false;

  const detachGesture = () => {
    if (!gestureArmed) return;
    gestureArmed = false;
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => {
      window.removeEventListener(type, resumeOnGesture, true);
    });
  };

  const resumeOnGesture = (event) => {
    detachGesture();
    if (btn.contains(event.target)) return; // 唱片键自己处理
    if (!audio.paused) return;
    audio.play().catch(() => {});
  };

  const armGesture = () => {
    if (gestureArmed) return;
    gestureArmed = true;
    ['pointerdown', 'keydown', 'touchstart'].forEach((type) => {
      window.addEventListener(type, resumeOnGesture, { capture: true, passive: true });
    });
  };

  btn.addEventListener('click', async () => {
    if (!audio.paused) {
      audio.pause();
      return;
    }
    try {
      await audio.play();
    } catch (err) {
      showFallback();
    }
  });

  audio.addEventListener('play', () => {
    detachGesture();
    setPlaying(true);
  });
  audio.addEventListener('pause', () => setPlaying(false));
  audio.addEventListener('timeupdate', () => {
    paintTime();
    sync();
  });
  audio.addEventListener('loadedmetadata', () => {
    if (durEl) durEl.textContent = fmt(audio.duration);
    paintTime();
  });
  audio.addEventListener('error', showFallback);

  if (audio.duration && Number.isFinite(audio.duration)) {
    if (durEl) durEl.textContent = fmt(audio.duration);
  }
  if (audio.error) showFallback();

  place(0, true);

  audio.play().catch(() => {
    armGesture();
    if (hint) hint.textContent = '轻触页面任意处开始播放 · 拖动皮肤可以转身';
  });

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => place(active, true), 120);
  });
})();

/* ============================================================
   金色光尘 + 鼠标视差（只做氛围，不抢主体）
   ============================================================ */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const dust = document.getElementById('dustCanvas');
  if (dust && dust.getContext && !reduce) {
    const ctx = dust.getContext('2d');
    const sprite = document.createElement('canvas');
    sprite.width = 32;
    sprite.height = 32;
    const sctx = sprite.getContext('2d');
    const glow = sctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    glow.addColorStop(0, 'rgba(236, 214, 170, 0.95)');
    glow.addColorStop(0.35, 'rgba(226, 199, 149, 0.4)');
    glow.addColorStop(1, 'rgba(226, 199, 149, 0)');
    sctx.fillStyle = glow;
    sctx.fillRect(0, 0, 32, 32);

    let w = 0;
    let h = 0;
    let dots = [];
    let raf = 0;
    let last = 0;

    const seed = () => {
      const count = Math.min(52, Math.max(16, Math.round((w * h) / 30000)));
      dots = Array.from({ length: count }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        size: 1.4 + Math.random() * 3.4,
        vx: (Math.random() - 0.5) * 0.09,
        vy: -(0.08 + Math.random() * 0.24),
        phase: Math.random() * Math.PI * 2,
        swing: 0.18 + Math.random() * 0.5,
        alpha: 0.18 + Math.random() * 0.42,
      }));
    };

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = dust.clientWidth;
      h = dust.clientHeight;
      dust.width = Math.round(w * dpr);
      dust.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
    };

    const frame = (now) => {
      raf = 0;
      const dt = last ? Math.min(3, (now - last) / 16.67) : 1;
      last = now;
      ctx.clearRect(0, 0, w, h);
      for (const dot of dots) {
        dot.phase += 0.01 * dt;
        dot.x += (dot.vx + Math.sin(dot.phase) * dot.swing * 0.16) * dt;
        dot.y += dot.vy * dt;
        if (dot.y < -12) {
          dot.y = h + 10;
          dot.x = Math.random() * w;
        }
        if (dot.x < -14) dot.x = w + 10;
        else if (dot.x > w + 14) dot.x = -10;
        const twinkle = 0.62 + Math.sin(dot.phase * 1.9) * 0.38;
        ctx.globalAlpha = dot.alpha * twinkle;
        ctx.drawImage(sprite, dot.x - dot.size, dot.y - dot.size, dot.size * 2, dot.size * 2);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (raf || !w || !h) return;
      last = 0;
      raf = requestAnimationFrame(frame);
    };

    const stop = () => {
      if (!raf) return;
      cancelAnimationFrame(raf);
      raf = 0;
    };

    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stop();
      else start();
    });
    resize();
    start();
  }

  if (fine && !reduce) {
    const memories = document.querySelector('.memories');
    const sceneGlow = document.querySelector('.scene-glow');
    if (memories && sceneGlow) {
      let tx = 0;
      let ty = 0;
      let cx = 0;
      let cy = 0;
      let raf = 0;

      const tick = () => {
        raf = 0;
        cx += (tx - cx) * 0.055;
        cy += (ty - cy) * 0.055;
        memories.style.transform = 'translate3d(' + (cx * 16).toFixed(2) + 'px,' + (cy * 12).toFixed(2) + 'px,0)';
        sceneGlow.style.transform = 'translate(-50%, -50%) translate3d('
          + (cx * 22).toFixed(2) + 'px,' + (cy * 16).toFixed(2) + 'px,0)';
        if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) {
          raf = requestAnimationFrame(tick);
        }
      };

      const kick = () => {
        if (!raf) raf = requestAnimationFrame(tick);
      };

      window.addEventListener('pointermove', (event) => {
        tx = (event.clientX / window.innerWidth - 0.5) * 2;
        ty = (event.clientY / window.innerHeight - 0.5) * 2;
        kick();
      }, { passive: true });

      window.addEventListener('pointerleave', () => {
        tx = 0;
        ty = 0;
        kick();
      });
    }
  }
})();
