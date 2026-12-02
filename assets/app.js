/* ============================================================
   白鹭洲 · 交互脚本
   导航毛玻璃 / 滚动进场 / 卡片轻微倾斜 / FAQ 展开 / 成果筛选
   无依赖，尊重 prefers-reduced-motion
   ============================================================ */
(() => {
  'use strict';

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

  /* ---------- 年份 ---------- */
  const yearEl = document.getElementById('year');
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  /* ---------- 遮罩保险丝 ----------
     CMS 数据层（site-data.js）就位后会给 <html> 加 cms-ready；
     万一它没加载或卡住，2.5 秒后强制亮出页面，绝不让人干等。 */
  window.setTimeout(() => {
    document.documentElement.classList.add('cms-ready');
    document.dispatchEvent(new CustomEvent('bz:ready'));
  }, 2500);

  /* ---------- Minecraft 皮肤头像 ----------
     写了正版 ID 就拿皮肤正脸当头像；两个源轮着试，
     都取不到再把头像换回那个字。静态卡片用 data-mc="ID" 标记。 */
  const SKIN_SOURCES = [
    (id, px) => 'https://mc-heads.net/avatar/' + id + '/' + px,
    (id, px) => 'https://minotar.net/helm/' + id + '/' + px + '.png',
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
    `<img src="${skinUrl(id, 0)}" alt="" loading="lazy" data-skin="${attr(id)}"` +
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

  /* ---------- 导航：滚过一屏变毛玻璃 ---------- */
  const nav = document.getElementById('nav');
  if (nav) {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        nav.classList.toggle('is-stuck', window.scrollY > 20);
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
    const onMast = () => {
      if (mastTick) return;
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

  /* ---------- 导航胶囊：跟着鼠标滑 ---------- */
  const navLinks = document.querySelector('.nav-links');
  const navPill = navLinks && navLinks.querySelector('.nav-pill');
  if (navLinks && navPill) {
    // 只取导航条这一层的链接：「更多」里的外链不该被胶囊逻辑接管
    const links = Array.from(navLinks.children)
      .filter((el) => el.tagName === 'A' && !el.classList.contains('nav-cta'));
    // 首页、加入、账号这几页没有对应的导航项：别把胶囊停在第一个链接上
    const current = navLinks.querySelector('a.is-current');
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

    // 点击先滑过去，滑完再跳页
    links.forEach((a) => {
      a.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        const href = a.getAttribute('href');
        if (!href || href.charAt(0) === '#') return;
        if (a === current) { e.preventDefault(); return; }
        e.preventDefault();
        place(a, true);
        window.setTimeout(() => { location.href = href; }, reduce ? 0 : 320);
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
    const fromHash = () => (location.hash === '#articles' ? 'articles' : 'dynamics');

    viewTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        if (tab.classList.contains('is-active')) return;
        const name = tab.dataset.view;
        paint(name, true);
        history.replaceState(
          null,
          '',
          name === 'articles' ? '#articles' : location.pathname + location.search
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

    chips.forEach((chip) => {
      chip.addEventListener('click', () => {
        if (chip.classList.contains('is-on')) return;
        const cat = chip.dataset.cat;
        chips.forEach((c) => c.classList.toggle('is-on', c === chip));

        // 内容可能被数据库渲染替换过，每次现取
        const cards = Array.from(feedList.children);
        let shown = 0;
        cards.forEach((el) => {
          const hit = cat === 'all' || el.dataset.cat === cat;
          el.hidden = !hit;
          if (!hit) return;
          el.classList.add('is-in');
          if (reduce || typeof el.animate !== 'function') return;
          el.animate(
            [
              { opacity: 0, transform: 'translateY(8px)' },
              { opacity: 1, transform: 'none' },
            ],
            {
              duration: 300,
              delay: shown * 50,
              easing: 'cubic-bezier(0.2, 0.7, 0.3, 1)',
              fill: 'backwards',
            }
          );
          shown += 1;
        });
        if (empty) empty.hidden = shown > 0;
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
  /* 文案可能由后台数据渲染（site-data.js），所以挂成函数，
     初次和 bz:render 后都对没绑过的条目补绑。 */
  const initFaq = () => {
    document.querySelectorAll('.faq-item').forEach((item) => {
      if (item.dataset.faqBound) return;
      const btn = item.querySelector('.faq-q');
      const panel = item.querySelector('.faq-a');
      if (!btn || !panel) return;
      item.dataset.faqBound = '1';

      btn.addEventListener('click', () => {
        const open = item.classList.contains('open');

        document.querySelectorAll('.faq-item.open').forEach((other) => {
          if (other === item) return;
          other.classList.remove('open');
          const ob = other.querySelector('.faq-q');
          const op = other.querySelector('.faq-a');
          if (ob) ob.setAttribute('aria-expanded', 'false');
          if (op) op.style.height = '0px';
        });

        item.classList.toggle('open', !open);
        btn.setAttribute('aria-expanded', String(!open));
        panel.style.height = open ? '0px' : `${panel.scrollHeight}px`;
      });
    });
  };
  initFaq();
  document.addEventListener('bz:render', initFaq);

  window.addEventListener('resize', () => {
    document.querySelectorAll('.faq-item.open .faq-a').forEach((panel) => {
      panel.style.height = 'auto';
      const h = panel.scrollHeight;
      panel.style.height = `${h}px`;
    });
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

  const railMetrics = () => {
    const view = window.innerHeight;
    const total = Math.max(document.documentElement.scrollHeight, view);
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
  window.addEventListener('resize', () => { railQueue(); railAwake(); }, { passive: true });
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
})();
