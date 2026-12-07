/* ============================================================
   白鹭洲 · 求助站文案
   从 settings 表读取 help_* 分组，把后台改过的文字贴回页面。
   读不到或字段为空时，保留 HTML 里的默认文案。
   本地缓存优先：先亮页面，网络回来后再静默替换。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  const CACHE_KEY = 'bz:help:copy:v1';
  const CACHE_TTL = 5 * 60 * 1000;
  const map = Object.create(null);
  let done;
  const ready = new Promise((resolve) => { done = resolve; });

  window.BZHelpCopy = {
    ready,
    get(key, fallback) {
      if (!key) return fallback;
      const v = map[key];
      return v == null || String(v).trim() === '' ? fallback : String(v);
    },
  };

  const setText = (el, value) => {
    const v = value == null ? '' : String(value).trim();
    if (v) el.textContent = v;
  };

  const setPlaceholder = (el, value) => {
    const v = value == null ? '' : String(value).trim();
    if (v) el.placeholder = v;
  };

  const absorb = (rows) => {
    (rows || []).forEach((row) => {
      if (!row || !row.key || !/^help_/.test(row.key)) return;
      if (!row.value || typeof row.value !== 'object') return;
      Object.keys(row.value).forEach((field) => {
        const v = row.value[field];
        if (v == null) return;
        map[row.key + '.' + field] = v;
      });
    });
  };

  const apply = () => {
    document.querySelectorAll('[data-hcopy]').forEach((el) => {
      setText(el, map[el.dataset.hcopy]);
    });
    document.querySelectorAll('[data-hcopy-ph]').forEach((el) => {
      setPlaceholder(el, map[el.dataset.hcopyPh]);
    });

    const each = (sel, key, kind) => {
      document.querySelectorAll(sel).forEach((el) => {
        if (kind === 'ph') setPlaceholder(el, map[key]);
        else setText(el, map[key]);
      });
    };

    // 顶栏 / 页脚 / 导航
    each('.hbrand-word', 'help_shared.brand');
    each('.hbrand-sub', 'help_shared.brand_sub');
    each('.hsearch-form input', 'help_shared.search_ph', 'ph');
    each('.hfunc .hcta', 'help_shared.publish');
    each('.hhome span', 'help_shared.home');
    each('.hfoot-brand b', 'help_shared.foot_brand');
    each('.hfoot-note', 'help_shared.foot_note');
    each('.hfoot-right a', 'help_shared.foot_home');

    each('.hnav-links a[data-nav="hall"]', 'help_shared.nav_hall');
    each('.hnav-links a[data-nav="guide"]', 'help_shared.nav_guide');
    each('.hnav-links a[data-nav="ticket"]', 'help_shared.nav_ticket');
    each('.page-tabs a[data-nav="hall"]', 'help_shared.nav_hall');
    each('.page-tabs a[data-nav="guide"]', 'help_shared.nav_guide');
    each('.page-tabs a[data-nav="ticket"]', 'help_shared.nav_ticket');
    each('.page-tabs a[href="/help/"]', 'help_shared.nav_cover');
  };

  /* 先用上次缓存的文案亮页面，脚本初始化不再等网络 */
  let cachedAt = 0;
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) {
      const box = JSON.parse(raw);
      if (box && Array.isArray(box.rows)) {
        absorb(box.rows);
        cachedAt = Number(box.t) || 0;
        apply();
      }
    }
  } catch (e) {
    /* 隐私模式 / 坏数据：直接用 HTML 默认文案 */
  }
  done();

  if (!cfg.url || !cfg.anonKey) return;

  const headers = {
    apikey: cfg.anonKey,
    Authorization: 'Bearer ' + cfg.anonKey,
    Accept: 'application/json',
  };

  fetch(cfg.url + '/rest/v1/settings?select=key,value', {
    headers,
    // 缓存还新鲜时把这次刷新降为低优先级，别抢首屏带宽
    priority: cachedAt && Date.now() - cachedAt < CACHE_TTL ? 'low' : 'auto',
  })
    .then((res) => (res.ok ? res.json() : []))
    .then((rows) => {
      if (!Array.isArray(rows) || !rows.length) return;
      const before = JSON.stringify(map);
      absorb(rows);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ t: Date.now(), rows }));
      } catch (e) {
        /* 容量满了就只保留当前内存里的文案 */
      }
      if (JSON.stringify(map) === before) return;
      apply();
      document.dispatchEvent(new CustomEvent('bz:helpcopy'));
    })
    .catch(() => {});
})();
