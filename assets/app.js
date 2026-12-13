/* ============================================================
   白鹭洲 · 交互脚本
   导航毛玻璃 / 滚动进场 / 卡片轻微倾斜 / FAQ 展开 / 成果筛选
   无依赖，尊重 prefers-reduced-motion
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

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- 年份 ---------- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- 首页：站标那一笔 ----------
     整站只留一个“有戏”的动作：打开首页时，把白鹭那道弧线画出来。
     一次会话只画一次，其余页面完全静态。 */
  (() => {
    if (location.pathname !== '/main/') return;
    try {
      if (sessionStorage.getItem('bz:mark')) return;
      sessionStorage.setItem('bz:mark', '1');
    } catch (e) { return; }
    const mark = document.querySelector('.nav .mark');
    if (mark) mark.classList.add('is-drawing');
  })();

  /* ---------- 时段环境光：只改背景，不动文字 ---------- */
  (() => {
    const h = new Date().getHours();
    const part = h >= 5 && h < 9 ? 'dawn' : h >= 9 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night';
    document.documentElement.dataset.daypart = part;
  })();

  /* ---------- 遮罩保险丝 ----------
     正常情况由 site-copy / site-data 拿到真实内容后再揭开；
     这里只在文案层或数据层根本没跑起来时兜底，绝不在等待期间先亮默认文案。 */
  window.setTimeout(() => {
    const expectsData = !!document.querySelector('script[src*="site-data.js"]');
    const dataRunning = window.__bzDataStarted;
    if (window.BZCopy && (!expectsData || dataRunning)) return;
    document.documentElement.classList.add('cms-ready');
    document.dispatchEvent(new CustomEvent('bz:ready'));
  }, 4000);
  /* ---------- Minecraft 皮肤头像 ----------
     写了正版 ID 就拿皮肤正脸当头像；两个源轮着试，
     都取不到再把头像换回那个字。静态卡片用 data-mc="ID" 标记。 */
  const SKIN_SOURCES = [
    (id, px) => 'https://minotar.net/helm/' + id + '/' + px + '.png',
    (id, px) => 'https://mc-heads.net/avatar/' + id + '/' + px,
  ];
  const SKIN_PX = 96;
  const attr = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  const skinUrl = (id, attempt = 0) => {
    const fn = SKIN_SOURCES[attempt];
    if (!fn) return '';
    return fn(encodeURIComponent(String(id).trim()), SKIN_PX);
  };

  const skinImg = (id, fallback) =>
    `<img src="${skinUrl(id, 0)}" alt="" loading="lazy" decoding="async" data-skin="${attr(id)}"` +
    ` data-try="0" data-fallback="${attr(fallback)}">`;

  /* error 不冒泡，所以挂在捕获阶段；换源、再不行换成字 */
  document.addEventListener('error', (ev) => {
    const img = ev.target;
    if (!img || img.tagName !== 'IMG' || !img.dataset.fallback) return;

    const id = img.dataset.skin;
    if (id) {
      const next = (parseInt(img.dataset.try || '0', 10) || 0) + 1;
      const url = skinUrl(id, next);
      if (url) {
        img.dataset.try = String(next);
        img.src = url;
        return;
      }
    }

    const holder = img.parentElement;
    const initial = img.dataset.fallback;
    img.remove();
    if (holder) {
      holder.textContent = initial;
      holder.classList.remove('has-skin');
    }
  }, true);

  /* HTML 里写死的头像：<div class="avatar" data-mc="Notch">A</div> */
  const hydrateSkins = () => {
    document.querySelectorAll('[data-mc]').forEach((el) => {
      const id = (el.getAttribute('data-mc') || '').trim();
      if (!id || el.querySelector('img')) return;
      const fallback = (el.textContent || '').trim() || '·';
      el.classList.add('has-skin');
      el.innerHTML = skinImg(id, fallback);
    });
  };
  hydrateSkins();
  document.addEventListener('bz:render', hydrateSkins);

  window.BZSkin = { url: skinUrl, imgHtml: skinImg };

  /* ---------- 通知铃铛 ----------
     大多数页面没有加载 auth.js；只有本地有登录痕迹时才补加载一份，
     匿名读者不多下脚本。铃铛先占位隐藏，确认是登录用户再出现。 */
  const ASSET_V = (() => {
    const src = (document.currentScript && document.currentScript.src) || '';
    const m = /[?&]v=([A-Za-z0-9]+)/.exec(src);
    return m ? '?v=' + m[1] : '';
  })();

  const BELL_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M18 9a6 6 0 10-12 0c0 5-2 6-2 6h16s-2-1-2-6" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 19a2.2 2.2 0 004 0" stroke-linecap="round"/></svg>';

  const bellNodes = [];
  const bellDots = [];
  const makeBell = (cls) => {
    const a = document.createElement('a');
    a.className = 'nav-bell ' + cls;
    a.href = '/main/notifications/';
    a.setAttribute('aria-label', '通知');
    a.innerHTML = BELL_ICON + '<span class="nav-bell-dot" hidden></span>';
    a.hidden = true;
    bellDots.push(a.querySelector('.nav-bell-dot'));
    bellNodes.push(a);
    return a;
  };

  const bellBar = document.querySelector('.nav-links');
  if (bellBar) {
    bellBar.insertBefore(makeBell('nav-bell-desktop'), bellBar.querySelector('.nav-cta'));
  }
  const bellNav = document.querySelector('.nav-in');
  if (bellNav) {
    bellNav.insertBefore(makeBell('nav-bell-mobile'), document.getElementById('navToggle'));
  }
  let drawerBell = null;
  const bellDrawer = document.getElementById('navDrawer');
  if (bellDrawer) {
    drawerBell = document.createElement('a');
    drawerBell.href = '/main/notifications/';
    drawerBell.className = 'nav-bell-drawer';
    drawerBell.innerHTML = '通知<em class="nav-bell-num" hidden></em>';
    drawerBell.hidden = true;
    bellDrawer.insertBefore(drawerBell, bellDrawer.querySelector('.drawer-cta'));
  }

  const hasSessionHint = () => {
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        if (/^sb-.*-auth-token$/.test(localStorage.key(i) || '')) return true;
      }
    } catch (e) { /* 隐私模式 */ }
    return false;
  };

  const ensureAuth = () => new Promise((resolve) => {
    if (window.BZAuth) return resolve(window.BZAuth);
    if (!hasSessionHint()) return resolve(null);
    const s = document.createElement('script');
    s.src = '/assets/auth.js' + ASSET_V;
    s.onload = () => resolve(window.BZAuth || null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });

  const paintBell = (count) => {
    const show = count !== null;
    bellNodes.forEach((b) => { b.hidden = !show; });
    if (drawerBell) drawerBell.hidden = !show;

    const n = count || 0;
    const text = n > 9 ? '9+' : String(n);
    bellDots.forEach((d) => {
      d.hidden = n === 0;
      d.textContent = text;
    });
    if (drawerBell) {
      const num = drawerBell.querySelector('.nav-bell-num');
      if (num) {
        num.hidden = n === 0;
        num.textContent = text;
      }
    }
  };

  const bootBell = async () => {
    const api = await ensureAuth();
    if (!api) return;
    await api.ready;

    let refreshTimer = null;
    const refresh = () => {
      // 登录状态一次启动会连着触发几次事件，合并成一次请求
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(async () => {
        const st = api.state;
        if (!st || !st.session || !st.client) {
          paintBell(null);
          return;
        }
        const { count, error } = await st.client
          .from('notifications')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', st.session.user.id)
          .is('read_at', null)
          .lte('deliver_at', new Date().toISOString());
        // 表还没建（phase9.sql 没跑）就不显示入口，别给人一个空页面
        paintBell(error ? null : (count || 0));
      }, 260);
    };

    refresh();
    api.onChange(() => { refresh(); });
    document.addEventListener('bz:notif', refresh);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) refresh();
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootBell);
  } else {
    bootBell();
  }

  /* ---------- 导航：滚过一屏变毛玻璃 ---------- */
  const nav = document.getElementById('nav');
  if (nav) {
    let ticking = false;
    let stuck = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        // 两档阈值：往下过 24px 才起玻璃，回到 8px 以下才收，
        // 免得在临界点上抖一下就闪一次
        const next = y > (stuck ? 8 : 24);
        if (next !== stuck) {
          stuck = next;
          nav.classList.toggle('is-stuck', stuck);
        }
        ticking = false;
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- 首屏视差（很轻，最多 26px） ---------- */
  const mast = document.querySelector('.masthead');
  if (mast && !reduce) {
    const ghost = mast.querySelector('.mast-ghost');
    let mastTick = false;
    let mastVisible = true;
    // 首屏滚出视口后，水印跑马灯和滚动提示就停住，别让它们一直占合成器
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([entry]) => {
        mastVisible = entry.isIntersecting;
        mast.classList.toggle('is-idle', !mastVisible);
      }, { rootMargin: '120px' }).observe(mast);
    }
    const onMast = () => {
      if (mastTick || !mastVisible) return;
      mastTick = true;
      requestAnimationFrame(() => {
        const p = Math.min(window.scrollY / (window.innerHeight || 1), 1);
        mast.style.setProperty('--my', `${(p * 26).toFixed(1)}px`);
        if (ghost) ghost.style.setProperty('--gx', `${(p * -34).toFixed(1)}px`);
        mastTick = false;
      });
    };
    window.addEventListener('scroll', onMast, { passive: true });
    onMast();
  }

  // 标签页切到后台时，连 CSS 动画一起停掉
  document.addEventListener('visibilitychange', () => {
    document.documentElement.classList.toggle('is-tab-hidden', document.hidden);
  });

  /* ---------- 导航胶囊：跟着鼠标滑 ---------- */
  const navLinks = document.querySelector('.nav-links');
  const navPill = navLinks && navLinks.querySelector('.nav-pill');
  if (navLinks && navPill) {
    // 只取导航条这一层的链接：「更多」里的外链不该被胶囊逻辑接管
    const links = Array.from(navLinks.children)
      .filter((el) => el.tagName === 'A' && !el.classList.contains('nav-cta'));
    // 首页、加入、账号这几页没有对应的导航项：别把胶囊停在第一个链接上
    // 详情页也一样——按路径归到所属栏目，胶囊才有地方停
    const NAV_SECTION = [
      ['/main/about/', ['/main/about/']],
      ['/main/history/', ['/main/history/']],
      ['/main/members/', ['/main/members/', '/main/islander/']],
      ['/main/works/', ['/main/works/', '/main/work/']],
      ['/main/community/', ['/main/community/', '/main/p/']],
    ];
    const here = location.pathname.replace(/\/+$/, '') + '/';
    let current = navLinks.querySelector('a.is-current');
    if (!current) {
      for (let i = 0; i < NAV_SECTION.length; i += 1) {
        const href = NAV_SECTION[i][0];
        const hit = NAV_SECTION[i][1].some((p) => here.indexOf(p) === 0);
        if (!hit) continue;
        current = navLinks.querySelector('a[href="' + href + '"]');
        if (current) {
          current.classList.add('is-current');
          current.setAttribute('aria-current', 'page');
        }
        break;
      }
    }
    // 副站 / 投影 / 机器坐标都在「更多」里：高亮按钮本身
    if (!current && /^\/main\/(projection|machines)\//.test(location.pathname)) {
      const moreBtn = navLinks.querySelector('.nav-more-btn');
      if (moreBtn) {
        moreBtn.classList.add('is-current');
        moreBtn.setAttribute('aria-current', 'page');
      }
    }
    const cs = getComputedStyle(navLinks);
    const bx = parseFloat(cs.borderLeftWidth) || 0;
    const by = parseFloat(cs.borderTopWidth) || 0;

    const place = (el, animate) => {
      if (!el) return;
      const box = el.getBoundingClientRect();
      const host = navLinks.getBoundingClientRect();
      if (!animate) navPill.style.transition = 'none';
      navPill.style.width = box.width + 'px';
      navPill.style.height = box.height + 'px';
      navPill.style.transform =
        `translate(${box.left - host.left - bx}px, ${box.top - host.top - by}px)`;
      navPill.style.opacity = '1';
      if (!animate) {
        requestAnimationFrame(() => { navPill.style.transition = ''; });
      }
    };

    place(current, false);

    // 点了就走：不再为等胶囊滑完而硬拖 320ms。
    // 跨页那一下由 View Transition 接管（nav-pill 已经挂了 view-transition-name）。
    links.forEach((a) => {
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const href = a.getAttribute('href');
        if (!href || href.charAt(0) === '#') return;
        if (a === current) { e.preventDefault(); return; }
        place(a, true);
      });
    });

    window.addEventListener('load', () => place(current, false));
    window.addEventListener('resize', () => place(current, false));
  }

  /* ---------- 导航「更多」：两个外站入口 ---------- */
  const moreWrap = document.querySelector('.nav-more');
  if (moreWrap) {
    const moreBtn = moreWrap.querySelector('.nav-more-btn');
    const moreMenu = moreWrap.querySelector('.nav-more-menu');
    const isMoreOpen = () => moreWrap.classList.contains('is-open');
    let moreTimer = 0;
    // hidden 是硬开关，动画得靠 class：先亮元素再播进场，
    // 关闭时等退场播完再 hidden，不然收起是硬切。
    const setMore = (open) => {
      window.clearTimeout(moreTimer);
      moreMenu.classList.toggle('is-in', open);
      moreMenu.classList.toggle('is-out', !open);
      moreWrap.classList.toggle('is-open', open);
      moreBtn.setAttribute('aria-expanded', String(open));
      if (open) {
        moreMenu.hidden = false;
        // 菜单一开就预热里面的站内页：点下去少等一次往返
        moreMenu.querySelectorAll('a[href^="/"]').forEach((a) => prefetch(a.getAttribute('href')));
        return;
      }
      moreTimer = window.setTimeout(() => {
        if (!isMoreOpen()) moreMenu.hidden = true;
      }, 150);
    };
    moreBtn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      setMore(!isMoreOpen());
    });
    document.addEventListener('click', (e) => {
      if (isMoreOpen() && !moreWrap.contains(e.target)) setMore(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isMoreOpen()) {
        setMore(false);
        moreBtn.focus();
      }
    });
  }

  /* ---------- 移动端菜单 ---------- */
  const toggle = document.getElementById('navToggle');
  const drawer = document.getElementById('navDrawer');
  if (toggle && drawer) {
    const setOpen = (open) => {
      drawer.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      document.body.classList.toggle('is-nav-open', open);
    };
    toggle.addEventListener('click', () => {
      setOpen(!drawer.classList.contains('is-open'));
    });
    drawer.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => setOpen(false));
    });
    // 点抽屉外面就收起，手机上不用再去找右上角
    document.addEventListener('click', (e) => {
      if (!drawer.classList.contains('is-open')) return;
      if (e.target.closest('#navDrawer') || e.target.closest('#navToggle')) return;
      setOpen(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.classList.contains('is-open')) setOpen(false);
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 860) setOpen(false);
    });
  }

  /* ---------- 站内页面预取 ----------
     鼠标/键盘落到导航或页脚链接上时，先把下一页 HTML 拉进缓存。
     不预执行脚本、不预请求数据，省流量也不改现有转场。 */
  const conn = navigator.connection || {};
  const canHover = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  const prefetched = new Set();
  const prefetch = (href) => {
    if (!href || href.charAt(0) !== '/' || prefetched.has(href)) return;
    if (/\.(png|jpe?g|webp|gif|svg|zip|pdf|mp4)$/i.test(href)) return;
    const link = document.createElement('link');
    link.rel = 'prefetch';
    link.as = 'document';
    link.href = href;
    document.head.appendChild(link);
    prefetched.add(href);
  };
  if (canHover && !conn.saveData && !/^2g/.test(conn.effectiveType || '')) {
    document.querySelectorAll('.nav-links a[href^="/"], .nav-drawer a[href^="/"], .foot-links a[href^="/"]')
      .forEach((a) => {
        const href = a.getAttribute('href');
        ['pointerenter', 'focus'].forEach((ev) =>
          a.addEventListener(ev, () => prefetch(href), { passive: true, once: true }));
      });
  }

  /* 空闲时把两个副站的 HTML 也预热掉：从主站过去少等一次往返。 */
  if (!conn.saveData && !/^2g/.test(conn.effectiveType || '')) {
    const warmSubsites = () => {
      ['/help/', '/music/'].forEach((href) => prefetch(href));
    };
    if (window.requestIdleCallback) window.requestIdleCallback(warmSubsites, { timeout: 3000 });
    else window.setTimeout(warmSubsites, 2400);
  }

  /* ---------- 跨页共享元素：把封面信息交给详情页 ----------
     帖子 / 成果的卡片图有 view-transition-name，详情页第一帧会用
     sessionStorage 里的同一张图占位，View Transition 就能从卡片长过去。 */
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a.topic-open, a.work[href^="/main/work/"]');
    if (!a) return;
    const img = a.querySelector('img');
    if (!img) return;
    const href = a.getAttribute('href') || '';
    let key = '';
    let id = '';
    const post = /^\/p\/\?id=([^&#]+)/.exec(href);
    const work = /^\/work\/\?id=([^&#]+)/.exec(href);
    if (post) { id = decodeURIComponent(post[1]); key = 'bz.vt.post.' + id; }
    else if (work) { id = decodeURIComponent(work[1]); key = 'bz.vt.work.' + id; }
    if (!key) return;
    try {
      sessionStorage.setItem(key, JSON.stringify({
        cover: img.currentSrc || img.src,
        title: (a.querySelector('h2, h3') || {}).textContent || '',
      }));
    } catch (err) { /* 隐私模式就算了 */ }
  });

  /* ---------- 滚动进场 ---------- */
  const revealEls = document.querySelectorAll('[data-reveal]');
  if (reduce || !('IntersectionObserver' in window)) {
    revealEls.forEach((el) => el.classList.add('is-in'));
  } else {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add('is-in');
          io.unobserve(entry.target);
          // 动画被系统或浏览器暂停时，别让内容一直停在透明状态
          window.setTimeout(() => {
            if (parseFloat(getComputedStyle(entry.target).opacity) < 0.05) {
              entry.target.style.animation = 'none';
              entry.target.style.opacity = '1';
            }
          }, 1800);
        });
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0.1 }
    );
    revealEls.forEach((el) => io.observe(el));
  }

  /* ---------- 社区：动态 / 文章 视图切换 ---------- */
  const viewTabs = Array.from(document.querySelectorAll('.tab[data-view]'));
  const viewPanels = Array.from(document.querySelectorAll('[data-view-panel]'));
  if (viewTabs.length && viewPanels.length) {
    const paint = (name, animate) => {
      viewTabs.forEach((t) => {
        const on = t.dataset.view === name;
        t.classList.toggle('is-active', on);
        t.setAttribute('aria-selected', String(on));
      });
      viewPanels.forEach((panel) => {
        const on = panel.dataset.viewPanel === name;
        panel.hidden = !on;
        if (!on) return;
        panel.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in'));
        panel.classList.add('is-in');
        if (!animate) return;
        panel.classList.remove('is-in');
        void panel.offsetWidth;
        panel.classList.add('is-in');
      });
    };
    const fromHash = () => {
      const h = location.hash.replace('#', '');
      return h === 'articles' || h === 'treehole' ? h : 'dynamics';
    };

    viewTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        if (tab.classList.contains('is-active')) return;
        const name = tab.dataset.view;
        paint(name, true);
        history.replaceState(
          null,
          '',
          name === 'dynamics' ? location.pathname + location.search : '#' + name
        );
      });
    });
    window.addEventListener('hashchange', () => paint(fromHash(), true));
    paint(fromHash(), false);
  }

  /* ---------- 社区：标签筛选 ---------- */
  const chips = Array.from(document.querySelectorAll('.chip[data-cat]'));
  const feedList = document.getElementById('feedList');
  if (chips.length && feedList) {
    const empty = document.querySelector('.feed-empty');
    let filterToken = 0;

    const cardsNow = () => Array.from(feedList.children)
      .filter((el) => !el.classList.contains('feed-skel'));

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        if (chip.classList.contains('is-on')) return;
        const cat = chip.dataset.cat;
        chips.forEach((c) => c.classList.toggle('is-on', c === chip));

        const cards = cardsNow();
        const match = (el) => cat === 'all' || el.dataset.cat === cat;
        const flush = () => {
          cards.forEach((el) => {
            el.hidden = !match(el);
            el.style.opacity = '';
            el.style.transform = '';
            el.getAnimations().forEach((a) => a.cancel());
          });
          if (empty) empty.hidden = cards.some(match);
        };

        if (reduce || typeof cards[0]?.animate !== 'function') { flush(); return; }
        // 连点第二次就不要再排队，直接切到结果
        if (filterToken) {
          filterToken = 0;
          flush();
          return;
        }

        const first = new Map();
        const staying = [];
        const leaving = [];
        const entering = [];
        cards.forEach((el) => {
          const visible = !el.hidden;
          const want = match(el);
          if (visible && want) {
            staying.push(el);
            first.set(el, el.getBoundingClientRect());
          } else if (visible) leaving.push(el);
          else if (want) entering.push(el);
        });

        const mine = ++filterToken;
        const alive = () => mine === filterToken;

        leaving.forEach((el) => {
          el.animate(
            [{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(0.97)' }],
            { duration: 150, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' }
          );
        });

        const settle = () => {
          if (!alive()) return;
          leaving.forEach((el) => { el.hidden = true; el.getAnimations().forEach((a) => a.cancel()); });
          entering.forEach((el) => { el.hidden = false; });
          if (empty) empty.hidden = cards.some(match);

          staying.forEach((el) => {
            const f = first.get(el);
            const l = el.getBoundingClientRect();
            const dx = f.left - l.left;
            const dy = f.top - l.top;
            if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
            el.animate(
              [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
              { duration: 320, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
            );
          });

          entering.forEach((el, i) => {
            el.animate(
              [{ opacity: 0, transform: 'scale(0.97)' }, { opacity: 1, transform: 'none' }],
              { duration: 260, delay: i * 35, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'both' }
            );
          });

          window.setTimeout(() => {
            if (!alive()) return;
            entering.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
            filterToken = 0;
          }, 300 + entering.length * 35);
        };

        window.setTimeout(settle, leaving.length ? 160 : 0);
      });
    });
  }

  /* ---------- 卡片轻微倾斜（首页拼贴） ---------- */
  if (!reduce && finePointer) {
    const MAX = 3.2;
    document.querySelectorAll('[data-tilt]').forEach((card) => {
      let raf = 0;
      card.addEventListener('pointermove', (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          card.style.transform = `perspective(900px) rotateX(${(-py * MAX).toFixed(2)}deg) rotateY(${(px * MAX).toFixed(2)}deg)`;
          raf = 0;
        });
      });
      card.addEventListener('pointerleave', () => {
        card.style.transform = '';
      });
    });
  }

  /* ---------- 成果卡：网格跟着指针走 ---------- */
  const bindWorkParallax = () => {
    if (reduce || !finePointer) return;
    const SHIFT = 6;
    document.querySelectorAll('.work').forEach((card) => {
      if (card.dataset.bound) return;
      card.dataset.bound = '1';
      const plate = card.querySelector('.plate');
      if (!plate) return;
      let raf = 0;
      card.addEventListener('pointermove', (e) => {
        if (raf) return;
        raf = requestAnimationFrame(() => {
          const r = card.getBoundingClientRect();
          const px = (e.clientX - r.left) / r.width - 0.5;
          const py = (e.clientY - r.top) / r.height - 0.5;
          plate.style.setProperty('--mx', `${(-px * SHIFT * 2).toFixed(1)}px`);
          plate.style.setProperty('--my', `${(-py * SHIFT * 2).toFixed(1)}px`);
          raf = 0;
        });
      });
      card.addEventListener('pointerleave', () => {
        plate.style.setProperty('--mx', '0px');
        plate.style.setProperty('--my', '0px');
      });
    });
  };
  bindWorkParallax();
  document.addEventListener('bz:render', bindWorkParallax);

  /* ---------- 数字滚动 ---------- */
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length) {
    const runCount = (el) => {
      const target = Number(el.dataset.count);
      if (!Number.isFinite(target)) return;
      if (reduce) {
        el.textContent = String(target);
        return;
      }
      const dur = 900;
      const t0 = performance.now();
      const step = (now) => {
        const p = Math.min((now - t0) / dur, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = String(Math.round(target * eased));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    if ('IntersectionObserver' in window) {
      const ioCount = new IntersectionObserver(
        (entries) => {
          entries.forEach((en) => {
            if (!en.isIntersecting) return;
            runCount(en.target);
            ioCount.unobserve(en.target);
          });
        },
        { threshold: 0.6 }
      );
      counters.forEach((el) => ioCount.observe(el));
    } else {
      counters.forEach(runCount);
    }
  }

  /* ---------- 点赞：按下去弹一下（事件委托，动态插入的卡片也生效） ---------- */
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.act');
    if (!btn || btn.matches('[data-like]')) return; // 真点赞由数据层接管
    const pressed = btn.getAttribute('aria-pressed');
    if (pressed !== null) {
      const next = pressed !== 'true';
      btn.setAttribute('aria-pressed', String(next));
      btn.classList.toggle('is-on', next);
      const num = Array.from(btn.childNodes)
        .reverse()
        .find((n) => n.nodeType === 3 && n.textContent.trim());
      if (num) {
        const v = parseInt(num.textContent.trim(), 10);
        if (!Number.isNaN(v)) num.textContent = ` ${v + (next ? 1 : -1)}`;
      }
    }
    if (reduce || typeof btn.animate !== 'function') return;
    btn.animate(
      [
        { transform: 'scale(1)' },
        { transform: 'scale(1.16)', offset: 0.4 },
        { transform: 'scale(1)' },
      ],
      { duration: 320, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
    );
  });

  /* ---------- FAQ 手风琴 ---------- */
  /* 文案可能整段由后台数据替换，用事件委托，换一批节点也照样能点开。 */
  document.addEventListener('click', (event) => {
    const btn = event.target.closest('.faq-q');
    if (!btn) return;
    const item = btn.closest('.faq-item');
    if (!item) return;
    const open = item.classList.contains('open');

    document.querySelectorAll('.faq-item.open').forEach((other) => {
      if (other === item) return;
      other.classList.remove('open');
      const otherBtn = other.querySelector('.faq-q');
      if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
    });

    item.classList.toggle('open', !open);
    btn.setAttribute('aria-expanded', String(!open));
  });

  /* ---------- 列表筛选（成果页 / 博客页通用） ---------- */
  const filters = document.querySelectorAll('.filter');
  if (filters.length) {
    const list = document.querySelector('#worksGrid, #postList');
    if (list) {
      const match = (el, cat) =>
        cat === 'all' || (el.dataset.cat || el.dataset.type) === cat;
      let token = 0;
      const kidsNow = () => Array.from(list.children);

      filters.forEach((btn) => {
        btn.addEventListener('click', () => {
          if (btn.classList.contains('is-active')) return;
          const cat = btn.dataset.filter;
          filters.forEach((b) => b.classList.toggle('is-active', b === btn));

          const kids = kidsNow();
          const flush = () => {
            kids.forEach((el) => {
              el.style.display = match(el, cat) ? '' : 'none';
              el.getAnimations().forEach((a) => a.cancel());
            });
          };

          kids.forEach((el) => {
            el.classList.add('is-in');
            el.getAnimations().forEach((a) => a.cancel());
          });

          if (reduce) {
            flush();
            return;
          }
          // 上一轮还没播完，这次直接切，不排队
          if (token) {
            token = 0;
            flush();
            return;
          }

          const first = new Map();
          const staying = [];
          const leaving = [];
          const entering = [];

          kids.forEach((el) => {
            const visible = el.style.display !== 'none';
            const want = match(el, cat);
            if (visible && want) {
              staying.push(el);
              first.set(el, el.getBoundingClientRect());
            } else if (visible) {
              leaving.push(el);
            } else if (want) {
              entering.push(el);
            }
          });

          const mine = ++token;
          const alive = () => mine === token;

          leaving.forEach((el) => {
            el.animate(
              [
                { opacity: 1, transform: 'scale(1)' },
                { opacity: 0, transform: 'scale(0.97)' },
              ],
              { duration: 160, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)', fill: 'forwards' }
            );
          });

          const settle = () => {
            if (!alive()) return;

            leaving.forEach((el) => {
              el.style.display = 'none';
              el.getAnimations().forEach((a) => a.cancel());
            });
            entering.forEach((el) => {
              el.style.display = '';
            });

            // FLIP：留下来的卡片滑到新位置
            staying.forEach((el) => {
              const f = first.get(el);
              const l = el.getBoundingClientRect();
              const dx = f.left - l.left;
              const dy = f.top - l.top;
              if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return;
              el.animate(
                [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }],
                { duration: 320, easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)' }
              );
            });

            entering.forEach((el, i) => {
              el.animate(
                [
                  { opacity: 0, transform: 'scale(0.97)' },
                  { opacity: 1, transform: 'none' },
                ],
                {
                  duration: 260,
                  delay: i * 40,
                  easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
                  fill: 'both',
                }
              );
            });

            window.setTimeout(() => {
              if (!alive()) return;
              entering.forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
              token = 0;
            }, 300 + entering.length * 40);
          };

          window.setTimeout(settle, leaving.length ? 170 : 0);
        });
      });
    }
  }

  /* ---------- 自绘滚动条 ----------
     原生那条交给 CSS 收起来，这里只负责画一条自己的。
     滚轮、键盘、锚点全是浏览器原生行为，这里不接管；
     唯一多出来的能力是可以按住滑块拖。 */
  const rail = document.createElement('div');
  rail.className = 'scroll-rail';
  rail.setAttribute('aria-hidden', 'true');
  const railThumb = document.createElement('span');
  railThumb.className = 'scroll-thumb';
  rail.appendChild(railThumb);
  document.body.appendChild(rail);

  let railRaf = 0;
  let railIdle = 0;
  let railDrag = null;
  let railTotal = 0; // 缓存页面总高度，滚动时不再反复读 scrollHeight

  const railMetrics = () => {
    const view = window.innerHeight;
    if (!railTotal) railTotal = Math.max(document.documentElement.scrollHeight, view);
    const total = railTotal;
    const max = Math.max(total - view, 1);
    // 滑块最短 44px，长页面也不会细成一条线
    const height = Math.max(44, Math.round((view / total) * view));
    const travel = Math.max(view - height, 1);
    const y = Math.min(window.scrollY, max);
    return { view, total, max, height, travel, top: Math.round((y / max) * travel) };
  };

  const railPaint = () => {
    railRaf = 0;
    const m = railMetrics();
    const scrollable = m.total > m.view + 1;
    rail.classList.toggle('is-on', scrollable);
    if (!scrollable) {
      rail.classList.remove('is-awake');
      return;
    }
    railThumb.style.height = `${m.height}px`;
    railThumb.style.transform = `translate3d(0, ${m.top}px, 0)`;
  };

  const railQueue = () => {
    if (railRaf) return;
    railRaf = window.requestAnimationFrame(railPaint);
  };

  const railAwake = () => {
    railQueue();
    if (!rail.classList.contains('is-on')) return;
    rail.classList.add('is-awake');
    window.clearTimeout(railIdle);
    railIdle = window.setTimeout(() => {
      if (!railDrag) rail.classList.remove('is-awake');
    }, 1200);
  };

  window.addEventListener('scroll', railAwake, { passive: true });
  window.addEventListener('resize', () => {
    railTotal = 0;
    railQueue();
    railAwake();
  }, { passive: true });
  // 数据渲染完 / 图片加载完，页面高度可能变了，重新量一次
  document.addEventListener('bz:render', () => { railTotal = 0; railQueue(); });
  document.addEventListener('load', (e) => {
    if (e.target && e.target.tagName === 'IMG') { railTotal = 0; railQueue(); }
  }, true);
  railQueue();

  railThumb.addEventListener('pointerenter', () => rail.classList.add('is-hover'));
  railThumb.addEventListener('pointerleave', () => {
    if (!railDrag) rail.classList.remove('is-hover');
  });

  railThumb.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    const m = railMetrics();
    e.preventDefault();
    railDrag = { y: e.clientY, scroll: window.scrollY, ratio: m.max / m.travel };
    // html 上有 scroll-behavior: smooth，拖动时必须临时关掉，否则跟不上手
    document.documentElement.style.scrollBehavior = 'auto';
    rail.classList.add('is-drag');
    try { railThumb.setPointerCapture(e.pointerId); } catch (err) {}
  });

  railThumb.addEventListener('pointermove', (e) => {
    if (!railDrag) return;
    const m = railMetrics();
    const next = railDrag.scroll + (e.clientY - railDrag.y) * railDrag.ratio;
    window.scrollTo(0, Math.max(0, Math.min(next, m.max)));
  });

  const railRelease = (e) => {
    if (!railDrag) return;
    railDrag = null;
    document.documentElement.style.scrollBehavior = '';
    rail.classList.remove('is-drag');
    try { railThumb.releasePointerCapture(e.pointerId); } catch (err) {}
    railAwake();
  };
  railThumb.addEventListener('pointerup', railRelease);
  railThumb.addEventListener('pointercancel', railRelease);

  /* ---------- 季节粒子：8–12 个，低透明度，只做氛围 ---------- */
  const initAmbient = () => {
    if (reduce || (conn && conn.saveData)) return;
    const month = new Date().getMonth() + 1;
    let kind = '';
    if (month === 2) kind = 'ember';            // 灯会前后：几点灯火
    else if (month >= 3 && month <= 5) kind = 'petal';
    else if (month >= 9 && month <= 11) kind = 'leaf';
    else if (month === 12 || month === 1) kind = 'snow';
    if (!kind) return;

    const count = window.innerWidth < 720 ? 14 : 22;
    const size = {
      ember: () => 3 + Math.random() * 3,
      petal: () => 5 + Math.random() * 4,
      leaf: () => 5 + Math.random() * 4.5,
      snow: () => 3.5 + Math.random() * 3.5,
    }[kind];
    const box = document.createElement('div');
    box.className = 'ambient ambient-' + kind;
    box.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < count; i++) {
      const dot = document.createElement('i');
      dot.style.left = (3 + Math.random() * 94).toFixed(2) + 'vw';
      dot.style.width = dot.style.height = size().toFixed(1) + 'px';
      dot.style.setProperty('--dx', ((Math.random() * 2 - 1) * 110).toFixed(0) + 'px');
      dot.style.setProperty('--o', (0.32 + Math.random() * 0.3).toFixed(2));
      dot.style.animationDuration = (12 + Math.random() * 16).toFixed(1) + 's';
      dot.style.animationDelay = (-Math.random() * 34).toFixed(1) + 's';
      box.appendChild(dot);
    }
    document.body.appendChild(box);
  };
  initAmbient();

  /* ---------- 页脚：服务器状态 ----------
     只显示服务器在线状态；如果 mcsrvstat 返回了玩家名单，
     也只和 members 表里的白鹭洲成员对一下，不列其他玩家。 */
  const initServerStatus = () => {
    const backend = window.BAILUZHOU_BACKEND || {};
    const srv = backend.server || {};
    if (!srv.host) return;
    const foot = document.querySelector('.foot-in > div');
    if (!foot) return;

    const label = srv.label || '服务器';
    const cacheKey = 'bz.srv.' + srv.host;
    const el = document.createElement('span');
    el.className = 'server-status';
    el.hidden = true;
    el.setAttribute('role', 'status');
    foot.appendChild(el);

    const readCache = () => {
      try { return JSON.parse(sessionStorage.getItem(cacheKey) || 'null'); } catch (e) { return null; }
    };
    const paint = (online, mine, hasList) => {
      el.hidden = false;
      el.classList.toggle('is-off', !online);
      if (!online) {
        el.textContent = label + ' 离线';
        el.title = 'Minecraft 服务器当前没有响应';
      } else if (hasList) {
        el.textContent = label + ' 在线 · 白鹭洲 ' + mine + ' 人在线';
        el.title = '只统计白鹭洲成员';
      } else {
        el.textContent = label + ' 在线';
        el.title = '在线名单未开放；名单可见时只统计白鹭洲成员';
      }
    };

    const cached = readCache();
    if (cached && Date.now() - cached.t < 60000) {
      paint(cached.online, cached.mine, cached.hasList);
      return;
    }

    fetch('https://api.mcsrvstat.us/3/' + encodeURIComponent(srv.host), { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        const online = !!data.online;
        const list = data.players && Array.isArray(data.players.list) ? data.players.list : [];
        const hasList = list.length > 0;
        const save = (mine) => {
          try { sessionStorage.setItem(cacheKey, JSON.stringify({ t: Date.now(), online, mine, hasList })); } catch (e) {}
          paint(online, mine, hasList);
        };
        if (!online || !hasList) return save(0);

        const base = String(backend.url || '').replace(/\/$/, '');
        if (!base || !backend.anonKey) return save(0);
        fetch(base + '/rest/v1/members?select=mc_id,section&status=eq.published', {
          headers: { apikey: backend.anonKey, Authorization: 'Bearer ' + backend.anonKey, Accept: 'application/json' },
        })
          .then((r) => (r.ok ? r.json() : []))
          .then((rows) => {
            const ids = new Set((rows || [])
              .filter((m) => m.mc_id && m.section !== 'thanks')
              .map((m) => String(m.mc_id).toLowerCase()));
            save(list.filter((name) => ids.has(String(name).toLowerCase())).length);
          })
          .catch(() => save(0));
      })
      .catch(() => {});
  };

  // 放到空闲时再查，不抢首屏和数据的带宽
  if (window.requestIdleCallback) window.requestIdleCallback(initServerStatus, { timeout: 2500 });
  else window.setTimeout(initServerStatus, 1800);

  /* ---------- 真实天气层 ----------
     单独一个脚本，空闲时才加载；投影页会自动把雨雪画进 3D 舞台，
     其他页面盖一层很淡的全屏天气。取不到天气就安静退出。 */
  const bootWeather = () => {
    if (document.querySelector('script[data-bz-weather]')) return;
    const s = document.createElement('script');
    s.src = '/assets/weather.js' + ASSET_V;
    s.defer = true;
    s.dataset.bzWeather = '1';
    document.head.appendChild(s);
  };
  if (window.requestIdleCallback) window.requestIdleCallback(bootWeather, { timeout: 3000 });
  else window.setTimeout(bootWeather, 1200);
})();
