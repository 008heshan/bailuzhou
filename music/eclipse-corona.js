/* ============================================================
   音乐站 · 日食 Canvas 日冕
   极细丝线 + 连续日晕 + 钻石环。
   独立模块，负责尺寸、动画循环与可见性判断。
   ============================================================ */

export const createEclipseCorona = (canvas) => {
  let raf = 0;
  let rays = [];
  let startedAt = 0;
  let ctx2d = null;

  const getCtx = () => {
    if (!canvas) return null;
    if (!ctx2d) {
      ctx2d = canvas.getContext('2d', { alpha: true, desynchronized: true });
    }
    return ctx2d;
  };

  const buildRays = () => {
    const list = [];
    const count = 96;
    for (let i = 0; i < count; i += 1) {
      const seed = Math.random();
      list.push({
        a: (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.08,
        len: 0.12 + Math.pow(seed, 1.6) * 0.36,
        w: 0.7 + Math.random() * 1.4,
        bend: (Math.random() - 0.5) * 0.08,
        wob: 0.0015 + Math.random() * 0.005,
        speed: 0.12 + Math.random() * 0.55,
        phase: Math.random(),
        alpha: 0.1 + Math.random() * 0.22,
        dash: 0.1 + Math.random() * 0.26,
      });
    }
    return list;
  };

  const resize = () => {
    if (!canvas) return 0;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxW = Math.round(width * dpr);
    const pxH = Math.round(height * dpr);
    if (canvas.width !== pxW || canvas.height !== pxH) {
      canvas.width = pxW;
      canvas.height = pxH;
    }
    const ctx = getCtx();
    if (!ctx) return 0;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return width;
  };

  const draw = (now) => {
    if (!canvas || !canvas.isConnected) return;
    const w = resize();
    if (!w) return;
    const ctx = getCtx();
    if (!ctx) return;
    const h = canvas.clientHeight;
    const t = Math.max(0, (now - startedAt) / 1000);
    const cx = w / 2;
    const cy = h / 2;
    /* 画布是黑胶的 2.2 倍，月盘与黑胶同大 */
    const moonR = w * 0.2273;
    const span = w * 0.24;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    /* 柔和日晕：先铺一层连续光晕，弱化丝线存在感 */
    const halo = ctx.createRadialGradient(cx, cy, moonR * 0.98, cx, cy, moonR + span);
    halo.addColorStop(0, 'rgba(255, 244, 214, 0.3)');
    halo.addColorStop(0.14, 'rgba(255, 224, 160, 0.17)');
    halo.addColorStop(0.45, 'rgba(255, 190, 110, 0.07)');
    halo.addColorStop(1, 'rgba(255, 150, 60, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, moonR + span, 0, Math.PI * 2);
    ctx.fill();
    const grad = ctx.createRadialGradient(cx, cy, moonR * 0.97, cx, cy, moonR + span);
    grad.addColorStop(0, 'rgba(255, 248, 228, 0.7)');
    grad.addColorStop(0.14, 'rgba(255, 228, 170, 0.4)');
    grad.addColorStop(0.45, 'rgba(255, 198, 116, 0.2)');
    grad.addColorStop(1, 'rgba(255, 148, 58, 0)');
    if (!rays.length) rays = buildRays();
    const traceRay = (ray) => {
      const angle = ray.a + Math.sin(t * ray.speed + ray.phase * 6.283) * ray.wob;
      const outer = moonR + span * ray.len * (0.9 + 0.1 * Math.sin(t * 0.6 + ray.phase * 9));
      const steps = 4;
      for (let s = 0; s <= steps; s += 1) {
        const k = s / steps;
        const r = moonR * 0.985 + (outer - moonR * 0.985) * k;
        const aa = angle + ray.bend * k * k;
        const x = cx + Math.cos(aa) * r;
        const y = cy + Math.sin(aa) * r;
        if (s === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      return outer;
    };
    /* 底层：柔化细丝，只留一点日冕纹理 */
    ctx.beginPath();
    rays.forEach((ray) => { traceRay(ray); });
    ctx.strokeStyle = grad;
    ctx.globalAlpha = 0.12;
    ctx.lineWidth = 1.1;
    ctx.setLineDash([]);
    ctx.stroke();
    /* 上层：更少、更淡的流光 */
    rays.forEach((ray) => {
      ctx.beginPath();
      const outer = traceRay(ray);
      ctx.strokeStyle = grad;
      ctx.globalAlpha = Math.max(0.015, ray.alpha * 0.6 * (0.55 + 0.45 * Math.sin(t * (0.8 + ray.speed) + ray.phase * 12.56)));
      ctx.lineWidth = ray.w;
      const lenPx = outer - moonR;
      ctx.setLineDash([lenPx * ray.dash * 0.2, lenPx * (0.45 + ray.dash)]);
      ctx.lineDashOffset = -((t * (0.35 + ray.speed) + ray.phase) % 1) * lenPx * 1.6;
      ctx.stroke();
    });
    ctx.restore();

    /* 钻石环：月盘边缘最亮的一小段弧 + 光珠 */
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const ringAngle = -0.92 + Math.sin(t * 0.16) * 0.05;
    ctx.strokeStyle = 'rgba(255, 252, 240, 0.8)';
    ctx.lineWidth = 0.8;
    ctx.shadowColor = 'rgba(255, 236, 180, 0.85)';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(cx, cy, moonR * 0.995, ringAngle - 0.15, ringAngle + 0.15);
    ctx.stroke();
    const bx = cx + Math.cos(ringAngle) * moonR;
    const by = cy + Math.sin(ringAngle) * moonR;
    const bead = ctx.createRadialGradient(bx, by, 0, bx, by, w * 0.022);
    bead.addColorStop(0, 'rgba(255, 255, 255, 1)');
    bead.addColorStop(0.18, 'rgba(255, 246, 215, 0.95)');
    bead.addColorStop(0.55, 'rgba(255, 205, 120, 0.35)');
    bead.addColorStop(1, 'rgba(255, 170, 80, 0)');
    ctx.fillStyle = bead;
    ctx.beginPath();
    ctx.arc(bx, by, w * 0.022, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const stop = () => {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
    if (!canvas) return;
    const ctx = getCtx();
    if (!ctx) return;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.restore();
  };

  const tick = (now) => {
    raf = 0;
    const active = document.body.classList.contains('is-eclipse') || document.body.classList.contains('theme-eclipse');
    if (!active) {
      stop();
      return;
    }
    draw(now);
    raf = window.requestAnimationFrame(tick);
  };

  const start = () => {
    if (!canvas) return;
    const active = document.body.classList.contains('is-eclipse') || document.body.classList.contains('theme-eclipse');
    if (!active) {
      stop();
      return;
    }
    if (!rays.length) rays = buildRays();
    if (!startedAt) startedAt = performance.now();
    if (raf) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      draw(performance.now());
      return;
    }
    raf = window.requestAnimationFrame(tick);
  };

  if (canvas && typeof ResizeObserver === 'function') {
    const observer = new ResizeObserver(() => {
      if (!raf) draw(performance.now());
    });
    observer.observe(canvas);
  }

  return { start, stop };
};
