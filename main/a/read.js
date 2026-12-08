/* ============================================================
   文章详情：/a/?slug=xxx
   直接从数据库读，后台写完新文章就有页面了。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  const $ = (s) => document.querySelector(s);
  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  const LABEL = { notice: '公告', retro: '复盘', method: '方法', note: '随笔' };

  const inline = (t) => {
    let s = esc(t);
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1">');
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g,
      '<a href="$2" target="_blank" rel="noopener">$1</a>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');
    return s;
  };

  const md = (src) => {
    const lines = String(src || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let para = [];
    let inList = false;

    const flush = () => { if (para.length) { out.push('<p>' + inline(para.join(' ')) + '</p>'); para = []; } };
    const closeList = () => { if (inList) { out.push('</ul>'); inList = false; } };

    lines.forEach((raw) => {
      const line = raw.trim();
      if (!line) { flush(); closeList(); return; }
      const h = /^#{1,3}\s+(.*)$/.exec(line);
      if (h) { flush(); closeList(); out.push('<h2>' + inline(h[1]) + '</h2>'); return; }
      const fig = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(line);
      if (fig) {
        flush(); closeList();
        out.push('<figure><img src="' + esc(fig[2]) + '" alt="' + esc(fig[1]) + '" loading="lazy">'
          + (fig[1] ? '<figcaption>' + esc(fig[1]) + '</figcaption>' : '') + '</figure>');
        return;
      }
      const q = /^>\s?(.*)$/.exec(line);
      if (q) { flush(); closeList(); out.push('<blockquote>' + inline(q[1]) + '</blockquote>'); return; }
      const li = /^[-*]\s+(.*)$/.exec(line);
      if (li) {
        flush();
        if (!inList) { out.push('<ul>'); inList = true; }
        out.push('<li>' + inline(li[1]) + '</li>');
        return;
      }
      para.push(line);
    });
    flush(); closeList();
    return out.join('');
  };

  const day = (v) => (v ? String(v).slice(0, 10).replace(/-/g, '.') : '');

  const fail = (text) => {
    $('#title').textContent = '找不到这篇';
    $('#kicker').textContent = '404';
    $('#meta').innerHTML = '';
    $('#body').innerHTML = `<p>${esc(text)}</p><p><a href="/main/community/#articles">← 回社区的文章列表</a></p>`;
  };

  const slug = new URLSearchParams(location.search).get('slug');
  if (!slug) return fail('地址里没带文章名。');
  if (!cfg.url || !cfg.anonKey) return fail('后端没配置。');

  const url = cfg.url.replace(/\/$/, '') +
    '/rest/v1/articles?select=*&status=eq.published&slug=eq.' + encodeURIComponent(slug);

  fetch(url, { headers: { apikey: cfg.anonKey, Accept: 'application/json' } })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status))))
    .then((rows) => {
      if (!rows.length) return fail('这篇可能还在审核，或者已经被删了。');
      const a = rows[0];

      document.title = a.title + ' · 白鹭洲';
      const setMeta = (sel, val) => {
        const el = document.querySelector(sel);
        if (el && val) el.setAttribute('content', val);
      };
      setMeta('meta[property="og:title"]', a.title + ' · 白鹭洲');
      setMeta('meta[property="og:description"]', a.excerpt || '白鹭洲的一篇文章。');
      setMeta('meta[name="description"]', a.excerpt || '白鹭洲的一篇文章。');
      $('#kicker').textContent = 'JOURNAL · ' + (LABEL[a.kind] || '随笔');
      $('#title').textContent = a.title;

      const parts = [];
      if (a.published_on) parts.push(day(a.published_on));
      const who = [a.author_group, a.author_name].filter(Boolean).join(' · ');
      if (who) parts.push(who);
      if (a.read_minutes) parts.push(a.read_minutes + ' 分钟');
      $('#meta').innerHTML = parts.map((p) => `<span>${esc(p)}</span>`).join('');

      $('#body').innerHTML = md(a.body || '');
      $('#tags').innerHTML = a.pinned
        ? '<span>置顶</span><span>' + esc(LABEL[a.kind] || '随笔') + '</span>'
        : '<span>' + esc(LABEL[a.kind] || '随笔') + '</span>';
    })
    .catch((e) => fail('读取失败：' + e.message));
})();
