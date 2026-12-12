/* ============================================================
   白鹭洲 · 全站文案层
   只负责 settings 里的文字和列表：替换 data-copy / data-copy-list，
   生成关于页章节。不依赖页面数据层，可以单独加载。

   页面 HTML 里的文字是兜底；后台配了字段才覆盖。
   数据页仍然加载 site-data.js，它从这里取文案和工具函数。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  /* ---------- 全站文案（settings 表，键值化） ---------- */

  const COPY = {}; // key -> value

  const copyGet = (path) => {
    let cur = COPY;
    for (const p of String(path).split('.')) {
      if (cur == null || typeof cur !== 'object') return undefined;
      cur = cur[p];
    }
    return cur;
  };

  /* 数组字段的渲染模板，产出的结构和页面里写死的兜底一致 */
  const LIST_RENDER = {
    'home-entries': (items) => items.map((e) => `<a class="entry" href="${esc(e.href || '#')}" data-reveal>
        <span class="n">${esc(e.n || '')}</span>
        <h2>${esc(e.title || '')}</h2>
        <p>${esc(e.desc || '')}</p>
        <svg class="go" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </a>`).join(''),

    'fact-pairs': (items) => items.map((f) =>
      `<div><span class="k">${esc(f.k)}</span><b>${esc(f.v)}</b></div>`).join(''),

    'about-meta': (items) => items.map((m) =>
      `<span>${esc(m.k)} <b>${esc(m.v)}</b></span>`).join(''),

    'tile-list': (items) => items.map((t) =>
      `<li><span>${esc(t.k)}</span><em>${esc(t.v)}</em></li>`).join(''),

    'badge-list': (items) => items.map((b) =>
      `<span class="badge"><i></i>${esc(b)}</span>`).join(''),

    /* 富文本块：值来自后台管理员，信任 HTML */
    'prose-blocks': (blocks) => blocks.map((b) => {
      if (b.t === 'lead') return `<p class="lead-in">${b.html || ''}</p>`;
      if (b.t === 'quote') return `<div class="pullquote"><p>${b.html || ''}</p></div>`;
      return `<p>${b.html || ''}</p>`;
    }).join(''),

    'roles': (items) => items.map((r) => `<div class="role">
        <span class="n">${esc(r.no || '')}</span>
        <h3>${esc(r.title || '')}</h3>
        <p>${esc(r.desc || '')}</p>
      </div>`).join(''),

    'dl-facts': (items) => items.map((f) =>
      `<div><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join(''),

    'join-steps': (items) => items.map((s) => `<div class="path-step" data-reveal>
        <span class="dot">${esc(s.no || '')}</span>
        <h3>${esc(s.title || '')}</h3>
        <p>${esc(s.desc || '')}</p>
      </div>`).join(''),

    'apply-meta': (items) => items.map((s) => `<span>${esc(s)}</span>`).join(''),

    'faq': (items) => items.map((f) => `<div class="faq-item">
        <button class="faq-q" type="button" aria-expanded="false">
          ${esc(f.q || '')}
          <span class="sign" aria-hidden="true"></span>
        </button>
        <div class="faq-a"><p>${esc(f.a || '')}</p></div>
      </div>`).join(''),

    'recruit-list': (items) => items.map((r) => `<div class="recruit">
        <h4>${esc(r.title || '')}</h4>
        <div class="meta"><span>${esc(r.meta || '')}</span><b>${esc(r.people || '')}</b></div>
      </div>`).join(''),

    'hire-list': (items) => items.map((h) => `<div class="help-row"><div><b>${esc(h.group || '')}</b><small>${esc(h.note || '')}</small></div><span>${esc(h.count || '')}</span></div>`).join(''),
  };

  const reveal = (root) => {
    const els = Array.from(root.querySelectorAll('[data-reveal]'));
    els.forEach((el, i) => el.style.setProperty('--d', i * 45 + 'ms'));
    const show = () => requestAnimationFrame(() => {
      els.forEach((el) => el.classList.add('is-in'));
      // 动画被系统或浏览器暂停时，别让内容一直停在透明状态
      window.setTimeout(() => {
        els.forEach((el) => {
          if (parseFloat(getComputedStyle(el).opacity) < 0.05) {
            el.style.animation = 'none';
            el.style.opacity = '1';
          }
        });
      }, 2600);
    });
    // 遮罩没揭开前先别播进场动画，等 cms-ready 一起淡入
    if (document.documentElement.classList.contains('cms-ready')) show();
    else document.addEventListener('bz:ready', show, { once: true });
  };

  /* 关于页章节：按数据里的顺序和内容类型整段生成。
     后台删掉一章、或把一章改成表格 / 分组，都不会留下空标题或旧兜底文字。 */
  const chapterHtml = (ch, i) => {
    if (!ch || typeof ch !== 'object') return '';
    const hasBlocks = Array.isArray(ch.blocks) && ch.blocks.length;
    const hasRoles = Array.isArray(ch.roles) && ch.roles.length;
    const hasFacts = Array.isArray(ch.facts) && ch.facts.length;

    let body = '';
    let anchor = '';
    if (hasBlocks) {
      body = '<div class="prose" data-reveal style="--d:100ms">'
        + LIST_RENDER['prose-blocks'](ch.blocks) + '</div>';
    } else if (hasRoles) {
      body = '<div class="roles" data-reveal style="--d:100ms">'
        + LIST_RENDER.roles(ch.roles) + '</div>';
      anchor = ' id="roles"';
    } else if (hasFacts) {
      body = '<dl class="facts" data-reveal style="--d:100ms">'
        + LIST_RENDER['dl-facts'](ch.facts) + '</dl>';
    }

    // 没有任何内容的章节整节不显示，不留一个空标题
    if (!body) return '';

    const no = ch.no || String(i + 1).padStart(2, '0');
    return `<section class="chapter"${anchor}>
      <div class="wrap chapter-grid">
        <div class="chapter-head" data-reveal>
          <div class="chapter-no">${esc(no)}</div>
          <h2>${esc(ch.title || '')}</h2>
          ${ch.note ? `<p class="note">${esc(ch.note)}</p>` : ''}
        </div>
        ${body}
      </div>
    </section>`;
  };

  const applyChapters = () => {
    const host = document.querySelector('[data-copy-chapters]');
    if (!host) return false;
    const chapters = copyGet(host.dataset.copyChapters);
    if (!Array.isArray(chapters)) return false;
    host.innerHTML = chapters.map(chapterHtml).join('');
    reveal(host);
    return true;
  };

  function applyCopy() {
    if (!Object.keys(COPY).length) return false;
    let touched = applyChapters();

    document.querySelectorAll('[data-copy]').forEach((el) => {
      const v = copyGet(el.dataset.copy);
      // 后台配了这个字段（哪怕清空了）就以后台为准；没配才用页面里的兜底文字
      if (typeof v === 'string') {
        el.innerHTML = v;
        touched = true;
      }
    });

    document.querySelectorAll('[data-copy-progress]').forEach((el) => {
      const v = Number(copyGet(el.dataset.copyProgress));
      if (Number.isFinite(v)) el.style.setProperty('--p', Math.min(Math.max(v, 0), 100) + '%');
    });

    document.querySelectorAll('[data-copy-href]').forEach((el) => {
      const v = copyGet(el.dataset.copyHref);
      if (typeof v === 'string' && v !== '') el.setAttribute('href', v);
    });

    document.querySelectorAll('[data-copy-list]').forEach((el) => {
      const items = copyGet(el.dataset.copyList);
      const fn = LIST_RENDER[el.dataset.copyRender || ''];
      if (!fn) return;

      const chapter = el.closest('.chapter');
      const path = el.dataset.copyList.split('.');
      const rootPath = path.slice(0, -2).join('.');
      const rootVal = copyGet(rootPath);

      if (!Array.isArray(items)) {
        // 关于页的章节被整段删掉时，标题和说明不能只靠兜底文字继续显示。
        // 只在章节数据本身还在、但这个章节 / 列表没了的情况下藏整节；
        // 整组文案都没配（老库）时仍保留页面里写好的兜底内容。
        if (chapter && rootVal !== undefined) chapter.hidden = true;
        return;
      }

      el.innerHTML = fn(items);
      if (!items.length) {
        // 列表被清空时只藏最小的一块，别连坐：join 的报名须知清空过，
        // closest('.section') 一度把四步和整张报名表都藏没了。
        // 章节正文清空则整节收起，免得只剩一个空标题。
        if (chapter) chapter.hidden = true;
        else (el.closest('.rail-card, .faq, .path') || el).hidden = true;
      } else {
        if (chapter) chapter.hidden = false;
        el.hidden = false;
        reveal(el);
      }
      touched = true;
    });

    return touched;
  }

  /* ---------- 启动 ---------- */

  const fetchRows = () => fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/settings?select=key,value', {
    headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey },
    priority: 'low',
  })
    .then((res) => (res.ok ? res.json() : null))
    .catch(() => null);

  const boot = async () => {
    if (!cfg.url || !cfg.anonKey || !window.fetch) return false;
    let rows = null;
    try {
      rows = window.__bzCopyReady ? await window.__bzCopyReady : null;
      if (!Array.isArray(rows)) rows = await fetchRows();
    } catch (e) {
      rows = null;
    }
    if (!Array.isArray(rows) || !rows.length) return false;
    rows.forEach((r) => { if (r && r.key) COPY[r.key] = r.value; });
    try {
      return applyCopy();
    } catch (e) {
      return false;
    }
  };

  const ready = boot().finally(() => {
    document.documentElement.classList.add('cms-copy');
    // copy-only 页没有数据层，文案就位即可揭幕；数据页等 site-data 自己加
    if (!document.querySelector('script[src*="site-data.js"]')) {
      document.documentElement.classList.add('cms-ready');
      document.dispatchEvent(new CustomEvent('bz:ready'));
    }
    document.dispatchEvent(new CustomEvent('bz:copy'));
  });

  window.BZCopy = { COPY, get: copyGet, apply: applyCopy, reveal, esc, ready };
})();
