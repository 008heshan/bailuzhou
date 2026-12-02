/* ============================================================
   白鹭洲 · 沉浸式观览
   历史页带图的条目点开后铺满整屏：黑底、大图、年份与说明。
   左右切换 / ESC 关闭 / 点背景关闭；手机上可以左右滑。
   只在页面里真的存在 [data-shot] 时才挂。
   ============================================================ */
(() => {
  'use strict';

  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  const shotsOf = () => Array.from(document.querySelectorAll('[data-shot]'));
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let box = null;
  let idx = 0;
  let open = false;

  const build = () => {
    box = document.createElement('div');
    box.className = 'shot-view';
    box.hidden = true;
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', '图片观览');
    box.innerHTML = `
      <div class="sv-stage">
        <img class="sv-img" alt="">
        <div class="sv-loading">正在载入…</div>
      </div>
      <button class="sv-close" type="button" aria-label="关闭">×</button>
      <button class="sv-nav sv-prev" type="button" aria-label="上一张">‹</button>
      <button class="sv-nav sv-next" type="button" aria-label="下一张">›</button>
      <div class="sv-cap">
        <span class="sv-year"></span>
        <h3 class="sv-title"></h3>
        <p class="sv-note"></p>
        <span class="sv-count"></span>
      </div>
      <div class="sv-dots"></div>`;
    document.body.appendChild(box);

    box.querySelector('.sv-close').addEventListener('click', close);
    box.querySelector('.sv-prev').addEventListener('click', () => step(-1));
    box.querySelector('.sv-next').addEventListener('click', () => step(1));
    box.addEventListener('click', (e) => {
      // 只有点在背景（不是图、不是按钮、不是说明）才关
      if (e.target === box || e.target.classList.contains('sv-stage')) close();
    });

    // 手机上左右滑
    let x0 = null;
    box.addEventListener('touchstart', (e) => {
      x0 = e.touches[0] && e.touches[0].clientX;
    }, { passive: true });
    box.addEventListener('touchend', (e) => {
      if (x0 == null) return;
      const x1 = e.changedTouches[0] && e.changedTouches[0].clientX;
      if (x1 == null) return;
      if (Math.abs(x1 - x0) > 46) step(x1 < x0 ? 1 : -1);
      x0 = null;
    }, { passive: true });
  };

  const paint = () => {
    const list = shotsOf();
    const el = list[idx];
    if (!el) return close();

    const img = box.querySelector('.sv-img');
    const loading = box.querySelector('.sv-loading');
    loading.hidden = false;
    img.classList.remove('is-in');
    img.onload = () => { loading.hidden = true; img.classList.add('is-in'); };
    img.onerror = () => { loading.textContent = '这张图没取到'; };
    img.src = el.dataset.shot || '';
    img.alt = el.dataset.shotTitle || '';

    box.querySelector('.sv-year').textContent = el.dataset.shotYear || '';
    box.querySelector('.sv-title').textContent = el.dataset.shotTitle || '';
    box.querySelector('.sv-note').textContent = el.dataset.shotNote || '';
    box.querySelector('.sv-count').textContent = (idx + 1) + ' / ' + list.length;

    const single = list.length < 2;
    box.querySelector('.sv-prev').hidden = single;
    box.querySelector('.sv-next').hidden = single;

    const dots = box.querySelector('.sv-dots');
    dots.hidden = single;
    dots.innerHTML = single ? '' : list.map((s, i) =>
      `<button type="button" class="sv-dot${i === idx ? ' is-on' : ''}" data-dot="${i}" aria-label="第 ${i + 1} 张"></button>`).join('');
    dots.querySelectorAll('[data-dot]').forEach((d) => {
      d.addEventListener('click', () => { idx = Number(d.dataset.dot); paint(); });
    });
  };

  function step(dir) {
    const n = shotsOf().length;
    if (n < 2) return;
    idx = (idx + dir + n) % n;
    paint();
  }

  function openAt(i, sourceEl) {
    if (!box) build();
    idx = i;
    const run = () => {
      box.hidden = false;
      open = true;
      document.documentElement.classList.add('is-shot-open');
      paint();
    };
    if (!reduceMotion && document.startViewTransition && sourceEl && sourceEl.tagName === 'IMG') {
      // 从卡片里的缩略图放大到全屏：旧图和新图共用同一个 view-transition-name
      sourceEl.style.viewTransitionName = 'shot-hero';
      const vt = document.startViewTransition(() => {
        sourceEl.style.viewTransitionName = '';
        run();
        box.classList.add('is-on');
        box.querySelector('.sv-img').style.viewTransitionName = 'shot-hero';
      });
      vt.finished.finally(() => {
        const img = box.querySelector('.sv-img');
        if (img) img.style.viewTransitionName = '';
      });
      return;
    }
    run();
    requestAnimationFrame(() => box.classList.add('is-on'));
  }

  function close() {
    if (!box || !open) return;
    open = false;
    box.classList.remove('is-on');
    document.documentElement.classList.remove('is-shot-open');
    const img = box.querySelector('.sv-img');
    if (img) img.style.viewTransitionName = '';
    window.setTimeout(() => {
      if (open) return;
      box.hidden = true;
      box.querySelector('.sv-img').removeAttribute('src');
    }, 260);
  }

  document.addEventListener('click', (e) => {
    const hit = e.target.closest('[data-shot]');
    if (!hit) return;
    e.preventDefault();
    const list = shotsOf();
    openAt(Math.max(0, list.indexOf(hit)), hit.querySelector('img'));
  });

  document.addEventListener('keydown', (e) => {
    if (!open) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(1); }
  });

  // 数据层晚一步把条目画出来也没关系：事件是委托在 document 上的
  window.BZShot = { open: openAt, close, esc };
})();
