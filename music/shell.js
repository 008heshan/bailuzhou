/* ============================================================
   白鹭洲 · 音乐站「常驻播放」
   ------------------------------------------------------------
   问题：整页跳转会销毁 <audio>，歌就断了。
   办法：播放中点到站内页面时，不离开这一页，而是把目标页
   装进一个铺满视口的 iframe，上面留一条迷你播放条。
   音乐站本体还在下面活着，声音不断，始终只有一个标签页。
   ============================================================ */
(() => {
  'use strict';
  if (!window.BZMusic) return;

  let wrap = null;
  let frame = null;
  let titleEl = null;

  const meta = (name) => wrap && wrap.querySelector('[data-' + name + ']');

  const paint = () => {
    if (!wrap || wrap.hidden) return;
    const s = window.BZMusic.getState();
    if (titleEl) titleEl.textContent = (s.track && s.track.title) || '正在播放';
    const sub = meta('shell-meta');
    if (sub) sub.textContent = s.track ? (s.track.artist || '音乐继续在后台') : '音乐继续在后台';
    const play = meta('shell-play');
    if (play) play.textContent = s.playing ? '暂停' : '播放';
  };

  const build = () => {
    wrap = document.createElement('div');
    wrap.className = 'bz-shell';
    wrap.hidden = true;
    wrap.innerHTML =
      '<div class="bz-shell-bar">' +
        '<button class="bz-shell-back" type="button" data-shell-back aria-label="回到音乐站">←</button>' +
        '<div class="bz-shell-now"><b data-shell-title>正在播放</b><span data-shell-meta>音乐继续在后台</span></div>' +
        '<button class="bz-shell-play" type="button" data-shell-play>暂停</button>' +
      '</div>' +
      '<iframe class="bz-shell-frame" title="站内页面" referrerpolicy="same-origin"></iframe>';
    document.body.appendChild(wrap);
    frame = wrap.querySelector('.bz-shell-frame');
    titleEl = wrap.querySelector('[data-shell-title]');

    wrap.addEventListener('click', (e) => {
      if (e.target.closest('[data-shell-back]')) { close(); return; }
      if (e.target.closest('[data-shell-play]')) {
        const s = window.BZMusic.getState();
        if (s.playing) window.BZMusic.pause();
        else window.BZMusic.play();
        setTimeout(paint, 60);
      }
    });

    // iframe 里点来点去，地址栏跟着走；这样复制出去的链接是对的
    frame.addEventListener('load', () => {
      let loc = null;
      try { loc = frame.contentWindow.location; } catch (e) { return; }
      if (!loc || loc.href === 'about:blank') return;
      const next = loc.pathname + loc.search + loc.hash;
      if (next !== location.pathname + location.search + location.hash) {
        try { history.replaceState({ bzShell: 1 }, '', next); } catch (e) { /* 忽略 */ }
      }
    });

    window.BZMusic.on(paint);
  };

  const open = (path) => {
    if (!wrap) build();
    frame.src = path;
    wrap.hidden = false;
    document.documentElement.classList.add('is-shell');
    try { history.pushState({ bzShell: 1 }, '', path); } catch (e) { /* 忽略 */ }
    paint();
  };

  const close = () => {
    if (!wrap || wrap.hidden) return;
    wrap.hidden = true;
    frame.src = 'about:blank';
    document.documentElement.classList.remove('is-shell');
    try { history.replaceState({}, '', '/music/'); } catch (e) { /* 忽略 */ }
  };

  /* 只在「正在放」的时候接管站内链接；没放歌就是普通跳转 */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href]');
    if (!a) return;
    if (a.target === '_blank' || a.hasAttribute('download') || 'shell' in a.dataset) return;
    let url = null;
    try { url = new URL(a.href, location.href); } catch (err) { return; }
    if (url.origin !== location.origin) return;
    if (!/^\/(main|help|admin)\//.test(url.pathname)) return;
    const s = window.BZMusic.getState();
    if (!s || !s.playing) return;
    e.preventDefault();
    open(url.pathname + url.search + url.hash);
  }, true);

  window.addEventListener('popstate', () => {
    if (wrap && !wrap.hidden) close();
  });
})();
