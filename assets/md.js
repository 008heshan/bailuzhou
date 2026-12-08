/* ============================================================
   白鹭洲 · 极简 markdown 渲染
   只认我们真的会用到的那几种：标题、段落、列表、引用、图片、链接、粗斜体。
   正文来自管理员或投稿，渲染前全部先 escape，再把语法换回标签。

   用法：window.BZmd.html(src)        -> HTML 字符串
        window.BZmd.plain(src, len)   -> 去掉标记的纯文本（列表摘要用）
   ============================================================ */
window.BZmd = (() => {
  'use strict';

  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  /* 只放行明确安全的链接协议，挡掉 javascript: / data: 等 */
  const safeUrl = (value) => {
    const url = String(value || '').trim();
    if (!url) return '';
    if (/^(https?:\/\/|mailto:|\/|#|\.{1,2}\/)/i.test(url)) return url;
    return '';
  };

  const inline = (t) => {
    let s = esc(t);
    // 行内图片：![说明](地址)
    s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, src) => {
      const url = safeUrl(src);
      return url ? '<img src="' + url + '" alt="' + alt + '" loading="lazy" decoding="async">' : alt;
    });
    // 链接
    s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, label, href) => {
      const url = safeUrl(href);
      return url ? '<a href="' + url + '" target="_blank" rel="noopener noreferrer">' + label + '</a>' : label;
    });
    // 行内代码
    s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
    s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
    s = s.replace(/(^|[^*])\*([^*\s][^*]*)\*(?!\*)/g, '$1<em>$2</em>');
    return s;
  };

  const html = (src) => {
    const lines = String(src || '').replace(/\r\n/g, '\n').split('\n');
    const out = [];
    let para = [];
    let inList = false;

    const flush = () => {
      if (!para.length) return;
      out.push('<p>' + inline(para.join(' ')) + '</p>');
      para = [];
    };
    const closeList = () => {
      if (!inList) return;
      out.push('</ul>');
      inList = false;
    };

    lines.forEach((raw) => {
      const line = raw.trim();
      if (!line) { flush(); closeList(); return; }

      const h = /^(#{1,3})\s+(.*)$/.exec(line);
      if (h) {
        flush(); closeList();
        out.push('<h2>' + inline(h[2]) + '</h2>');
        return;
      }

      // 独占一行的图片：单独成图，带说明
      const fig = /^!\[([^\]]*)\]\(([^)\s]+)\)$/.exec(line);
      if (fig) {
        flush(); closeList();
        const src = safeUrl(fig[2]);
        if (!src) {
          out.push('<p>' + inline(line) + '</p>');
          return;
        }
        out.push('<figure><img src="' + src + '" alt="' + esc(fig[1]) + '" loading="lazy" decoding="async">'
          + (fig[1] ? '<figcaption>' + esc(fig[1]) + '</figcaption>' : '') + '</figure>');
        return;
      }

      const q = /^>\s?(.*)$/.exec(line);
      if (q) {
        flush(); closeList();
        out.push('<blockquote>' + inline(q[1]) + '</blockquote>');
        return;
      }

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

  /* 列表摘要：把标记全部抹掉，压缩空白，按字数截断 */
  const plain = (src, max) => {
    let s = String(src || '');
    s = s.replace(/!\[([^\]]*)\]\([^)]*\)/g, ' ');
    s = s.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1');
    s = s.replace(/`([^`]+)`/g, '$1');
    s = s.replace(/[*_>#]+/g, ' ');
    s = s.replace(/\s+/g, ' ').trim();
    const n = Number(max) || 0;
    return n && s.length > n ? s.slice(0, n).trimEnd() + '…' : s;
  };

  return { html, plain, esc, safeUrl };
})();
