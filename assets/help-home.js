/* ============================================================
   白鹭洲 · 求助站首页（轻量版）
   首页只需要顶栏、入场和搜索，不需要大厅/工单那套逻辑。
   完整交互仍在 help.js，只加载在大厅、指南和工单页。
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

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  const bindNav = () => {
    const nav = $('#hnav');
    if (!nav) return;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        nav.classList.toggle('is-stuck', window.scrollY > 16);
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  };

  const bindReveal = () => {
    const els = $$('[data-reveal]');
    if (reduce || !('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach((el) => io.observe(el));
  };

  const bindBeacon = () => {
    const hero = $('.hero');
    const beacon = $('[data-beacon]');
    const dial = beacon && beacon.querySelector('.beacon-dial');
    if (!hero) return;

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(([entry]) => {
        hero.classList.toggle('is-idle', !entry.isIntersecting);
      }, { rootMargin: '120px' });
      io.observe(hero);
    }

    if (!dial || reduce || !fine) return;

    let raf = 0;
    hero.addEventListener('pointermove', (e) => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const r = hero.getBoundingClientRect();
        const px = ((e.clientX - r.left) / r.width - 0.5) * 12;
        const py = ((e.clientY - r.top) / r.height - 0.5) * 10;
        dial.style.setProperty('--bx', px.toFixed(1) + 'px');
        dial.style.setProperty('--by', py.toFixed(1) + 'px');
        raf = 0;
      });
    });
    hero.addEventListener('pointerleave', () => {
      dial.style.setProperty('--bx', '0px');
      dial.style.setProperty('--by', '0px');
    });
  };

  const bindSearch = () => {
    const shell = $('[data-search-shell]');
    const form = $('#globalSearch');
    const input = $('#globalSearchInput');
    const toggle = $('[data-search-toggle]');
    const clearBtn = $('[data-global-search-clear]');
    const nav = $('#hnav');
    if (!shell || !form || !input) return;

    const syncClear = () => {
      const has = !!input.value.trim();
      if (clearBtn) clearBtn.hidden = !has;
      shell.classList.toggle('has-value', has);
    };

    let open = false;
    const setOpen = (next) => {
      open = next;
      shell.classList.toggle('is-open', next);
      if (nav) nav.classList.toggle('is-searching', next);
      if (toggle) {
        toggle.setAttribute('aria-expanded', String(next));
        toggle.setAttribute('aria-label', next ? '关闭搜索' : '打开搜索');
      }
      if (next) setTimeout(() => input.focus(), 380);
      else input.blur();
    };

    input.addEventListener('input', syncClear);
    shell.addEventListener('click', (e) => {
      if (e.target.closest('[data-search-toggle]') || e.target.closest('[data-global-search-clear]')) return;
      if (!open) setOpen(true);
      else if (e.target === input) input.focus();
    });
    if (toggle) {
      toggle.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setOpen(!open);
      });
    }
    if (clearBtn) {
      clearBtn.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        input.value = '';
        syncClear();
        input.focus();
      });
    }
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = input.value.trim();
      location.href = '/help/hall/' + (q ? '?q=' + encodeURIComponent(q) : '');
    });
    document.addEventListener('pointerdown', (e) => {
      if (open && !shell.contains(e.target)) setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && open) setOpen(false);
    });

    syncClear();
  };

  const paintAccount = (st) => {
    const link = $('[data-account]');
    if (!link) return;
    const label = $('[data-account-label]', link);
    if (!st || !st.session) {
      link.classList.remove('is-in');
      link.href = '/main/account/';
      if (label) label.textContent = '登录';
      link.removeAttribute('title');
      return;
    }
    const nickname = String((st.profile && st.profile.nickname) || '').trim();
    const name = nickname || '已登录';
    link.classList.add('is-in');
    link.href = '/main/account/';
    if (label) label.textContent = name.length > 6 ? name.slice(0, 6) + '…' : name;
    link.title = name + ' · 账号';
  };

  const bindAuth = async () => {
    if (!window.BZAuth) return;
    try {
      const st = await window.BZAuth.ready;
      paintAccount(st);
      window.BZAuth.onChange((next) => paintAccount(next));
    } catch (e) { /* 保持匿名态 */ }
  };

  const bindPublish = () => {
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-open-publish]')) return;
      e.preventDefault();
      location.href = '/help/hall/?publish=1';
    });
  };

  const prefetchSites = () => {
    const conn = navigator.connection || {};
    if (conn.saveData || /^2g/.test(conn.effectiveType || '')) return;
    ['/main/', '/music/'].forEach((href) => {
      if (document.querySelector('link[rel="prefetch"][href="' + href + '"]')) return;
      const link = document.createElement('link');
      link.rel = 'prefetch';
      link.as = 'document';
      link.href = href;
      document.head.appendChild(link);
    });
  };

  const init = () => {
    const year = $('#year');
    if (year) year.textContent = String(new Date().getFullYear());

    document.documentElement.dataset.reveal = 'on';
    document.addEventListener('visibilitychange', () => {
      document.body.classList.toggle('is-hidden', document.hidden);
    });

    bindNav();
    bindReveal();
    bindBeacon();
    bindSearch();
    bindPublish();
    bindAuth();

    if (window.requestIdleCallback) window.requestIdleCallback(prefetchSites, { timeout: 3000 });
    else window.setTimeout(prefetchSites, 2400);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
