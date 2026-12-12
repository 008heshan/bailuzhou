/* ============================================================
   白鹭洲 · 工程详情
   地址里带 ?id=，从 works 表取一条已发布的工程。
   没有详情正文时，就把封面、描述和年份排成一页，不留空链接。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  const root = document.getElementById('workDetail');
  if (!root) return;

  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  const LABEL = { build: '建筑', land: '景观', event: '活动' };

  const fail = (text) => {
    root.innerHTML = `<div class="feed-blank wd-empty" data-reveal>
      <b>${esc(text)}</b>
      <p>地址里的工程可能已经下线，或者链接不完整。</p>
      <a class="btn btn-ghost" href="/main/works/">回成果列表 →</a>
    </div>`;
    root.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in'));
  };

  const id = new URLSearchParams(location.search).get('id');
  if (!cfg.url || !cfg.anonKey || !id) {
    fail('没找到这个工程');
    return;
  }

  const base = cfg.url.replace(/\/$/, '');
  const url = base + '/rest/v1/works?select=*&id=eq.' + encodeURIComponent(id) + '&status=eq.published&limit=1';

  fetch(url, {
    headers: { apikey: cfg.anonKey, Authorization: 'Bearer ' + cfg.anonKey, Accept: 'application/json' },
  })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
    .then((rows) => {
      const w = Array.isArray(rows) ? rows[0] : null;
      if (!w) { fail('这个工程还没公开'); return; }

      const kind = LABEL[w.category] || '建筑';
      document.title = w.title + ' · 白鹭洲';
      const desc = document.querySelector('meta[name="description"]');
      if (desc) desc.setAttribute('content', w.description || (w.title + ' · 白鹭洲工程'));

      const hero = w.cover_url
        ? `<figure class="wd-hero"><img src="${esc(w.cover_url)}" alt="${esc(w.title || '')}" decoding="async" style="view-transition-name: work-cover-${esc(w.id)}"></figure>`
        : `<div class="wd-hero wd-glyph"><span>${esc(w.glyph || '洲')}</span></div>`;

      root.innerHTML = `
        <div class="kicker">WORKS · ${esc(kind)}</div>
        <h1>${esc(w.title || '未命名工程')}</h1>
        <div class="wd-meta">
          <span>${esc(kind)}</span>
          ${w.year ? `<span>${esc(w.year)}</span>` : ''}
        </div>
        ${hero}
        ${w.description ? `<p class="wd-desc">${esc(w.description)}</p>` : ''}
        ${w.link ? `<div class="wd-actions"><a class="btn btn-primary" href="${esc(w.link)}" target="_blank" rel="noopener noreferrer">打开相关链接 →</a></div>` : ''}
        <p class="wd-note">更多过程图和细节还在整理。想聊这个工程，去社区发一条。</p>
        <div id="workRelated"></div>`;

      root.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('is-in'));
      loadRelated(w.id);
    })
    .catch(() => fail('工程读取失败'));

  /* 互链的反向：社区里挂了这个工程的帖子，在这儿列出来。
     phase18 没跑时查询会 400，静默跳过。 */
  function loadRelated(workId) {
    const box = document.getElementById('workRelated');
    if (!box) return;
    const q = '/rest/v1/posts?select=id,title,is_anonymous,author_name,created_at'
      + '&status=eq.published&link_kind=eq.work&link_ref=eq.' + encodeURIComponent(workId)
      + '&order=created_at.desc&limit=6';
    fetch(base + q, { headers: { apikey: cfg.anonKey, Accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (!Array.isArray(rows) || !rows.length) return;
        box.innerHTML = `<section class="wd-related">
          <h2>社区里的相关讨论 <span>${rows.length}</span></h2>
          ${rows.map((p) => `<a class="wd-rel" href="/main/p/?id=${encodeURIComponent(p.id)}">
            <b>${esc(p.title || '（无标题）')}</b>
            <span>${p.is_anonymous ? '树洞' : esc(p.author_name || '岛民')} · ${esc(String(p.created_at || '').slice(0, 10))}</span>
          </a>`).join('')}
        </section>`;
      })
      .catch(() => { /* 没这功能就当没有 */ });
  }
})();
