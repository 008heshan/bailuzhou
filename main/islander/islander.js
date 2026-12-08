/* ============================================================
   岛民名片
   公开页：任何人带 ?id=<uuid> 都能看（只展示已激活成员）。
   自己的名片会多出邀请码和「保存图片」。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  const cardEl = document.getElementById('islanderCard');
  const sideEl = document.getElementById('islanderSide');

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));

  const initialOf = (name) => {
    const n = String(name || '').trim();
    const m = /^成员\s*(.+)$/.exec(n);
    return (m ? m[1].charAt(0) : n.charAt(0)) || '·';
  };

  const dateText = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' +
      String(d.getDate()).padStart(2, '0');
  };

  const toast = (text) => {
    let el = document.querySelector('.bz-toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'bz-toast';
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add('is-on');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('is-on'), 1900);
  };

  const rpc = async (fn, args) => {
    let st = null;
    if (window.BZAuth) {
      try { st = await window.BZAuth.ready; } catch (e) { st = null; }
    }
    if (st && st.session && st.client) {
      const { data, error } = await st.client.rpc(fn, args || {});
      if (error) throw error;
      return data;
    }
    const res = await fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: {
        apikey: cfg.anonKey,
        Authorization: 'Bearer ' + cfg.anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(args || {}),
    });
    if (!res.ok) throw new Error(fn + ' ' + res.status);
    return res.json();
  };

  const api = async (table, query) => {
    const res = await fetch(cfg.url.replace(/\/$/, '') + '/rest/v1/' + table + '?' + query, {
      headers: { apikey: cfg.anonKey, Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(table + ' ' + res.status);
    return res.json();
  };

  const avaHtml = (card) => {
    const name = card.name || '成员';
    if (card.avatar_url) {
      return `<img src="${esc(card.avatar_url)}" alt="" data-fallback="${esc(initialOf(name))}">`;
    }
    if (card.mc_id && window.BZSkin) {
      return window.BZSkin.imgHtml(card.mc_id, initialOf(name));
    }
    return esc(initialOf(name));
  };

  const badgeHtml = (b) => `<span class="islander-badge${b.earned ? ' is-on' : ''}" title="${esc(b.desc || '')}">
      <i>${b.earned ? '✦' : '·'}</i>${esc(b.name)}
    </span>`;

  const gate = (title, text, link) => {
    cardEl.classList.remove('cms-wait', 'cms-skeleton');
    cardEl.innerHTML = `<div class="islander-gate">
      <b>${esc(title)}</b>
      <p>${esc(text)}</p>
      ${link ? `<a class="btn btn-ghost" href="${esc(link.href)}">${esc(link.text)} →</a>` : ''}
    </div>`;
    document.documentElement.classList.add('cms-ready');
  };

  const setMeta = (sel, val) => {
    const el = document.querySelector(sel);
    if (el && val) el.setAttribute('content', val);
  };

  const render = async (card, posts, code) => {
    const s = card.stats || {};
    const badges = card.badges || [];
    const earned = badges.filter((b) => b.earned);
    const next = badges.find((b) => !b.earned);
    const joined = dateText(card.joined_at);

    document.title = card.name + ' · 岛民名片 · 白鹭洲';
    setMeta('meta[property="og:title"]', card.name + ' · 岛民名片 · 白鹭洲');
    setMeta('meta[name="description"]', card.bio || (card.name + ' 的白鹭洲岛民名片'));
    setMeta('meta[property="og:description"]', card.bio || (card.name + ' 的白鹭洲岛民名片'));
    setMeta('meta[property="og:url"]', location.href);

    cardEl.classList.remove('cms-wait', 'cms-skeleton');
    cardEl.innerHTML = `
      <div class="islander-id">
        <span class="avatar${card.avatar_url || card.mc_id ? ' has-skin' : ''} islander-ava">${avaHtml(card)}</span>
        <div class="islander-id-main">
          <div class="islander-tag">BAILUZHOU · ISLANDER</div>
          <h2>${esc(card.name)}</h2>
          ${card.bio ? `<p class="islander-bio">${esc(card.bio)}</p>` : ''}
          <p class="islander-meta">
            ${joined ? '加入于 ' + esc(joined) : ''}
            ${card.joined_days ? ' · 岛上第 ' + card.joined_days + ' 天' : ''}
            ${card.mc_id ? ' · ' + esc(card.mc_id) : ''}
          </p>
        </div>
      </div>

      <div class="islander-stats">
        <div><b>${s.posts || 0}</b><span>动态</span></div>
        <div><b>${s.likes || 0}</b><span>获赞</span></div>
        <div><b>${s.comments || 0}</b><span>评论</span></div>
        <div><b>${s.checkins || 0}</b><span>累计签到</span></div>
        <div><b>${s.streak || 0}</b><span>连续签到</span></div>
        <div><b>${s.events || 0}</b><span>参与活动</span></div>
      </div>

      <div class="islander-badges">
        ${earned.map(badgeHtml).join('')}
        ${next ? `<span class="islander-badge is-next">下一枚 · ${esc(next.name)}
          ${Math.min(next.now || 0, next.need || 1)}/${next.need || 1}</span>` : ''}
      </div>

      <div class="islander-actions">
        <button class="btn btn-ghost acct-mini" type="button" data-copy-card>复制名片链接</button>
        <button class="btn btn-ghost acct-mini" type="button" data-save-card>保存名片图</button>
        ${card.is_self ? '<a class="btn btn-ghost acct-mini" href="/main/account/">编辑资料</a>'
          : '<a class="btn btn-ghost acct-mini" href="/main/community/">去社区</a>'}
      </div>`;

    sideEl.hidden = false;
    sideEl.innerHTML = `
      <div class="islander-side-card">
        <div class="islander-side-title">最近发布 <span>POSTS</span></div>
        ${posts.length
          ? posts.map((p) => `<a class="islander-post" href="/main/p/?id=${encodeURIComponent(p.id)}">
              <b>${esc(p.title || '（无标题）')}</b>
              <span>${p.likes || 0} 赞 · ${p.comments || 0} 评论</span>
            </a>`).join('')
          : '<p class="islander-empty">还没发过动态。第一条可以从一张图开始。</p>'}
      </div>

      ${card.is_self ? `
      <div class="islander-side-card">
        <div class="islander-side-title">邀请朋友 <span>INVITE</span></div>
        ${code ? `<div class="invite-row"><code>${esc(code)}</code>
            <button class="acct-clear" type="button" data-copy-invite="${esc(code)}">复制链接</button>
          </div>
          <p class="acct-hint">朋友点开链接注册，邀请码会自动填好。已经带进来 ${s.invites || 0} 位。</p>`
          : '<p class="islander-empty">邀请码暂时读不到。</p>'}
      </div>` : `
      <div class="islander-side-card">
        <div class="islander-side-title">也想有一张？ <span>JOIN</span></div>
        <p class="islander-empty">注册账号，再找群里的朋友要一个邀请码，就能开始攒自己的名片。</p>
        <div class="rail-actions">
          <a class="rail-btn is-solid" href="/main/account/">注册 / 登录</a>
          <a class="rail-btn" href="/main/join/">了解我们</a>
        </div>
      </div>`}`;

    document.documentElement.classList.add('cms-ready');
    document.dispatchEvent(new CustomEvent('bz:render'));
  };

  /* ---------- 生成可保存的名片图 ---------- */

  const roundRect = (ctx, x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };

  const loadImg = (src) => new Promise((resolve, reject) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    const timer = setTimeout(() => reject(new Error('timeout')), 3500);
    im.onload = () => { clearTimeout(timer); resolve(im); };
    im.onerror = () => { clearTimeout(timer); reject(new Error('error')); };
    im.src = src;
  });

  const drawWrap = (ctx, text, x, y, maxW, lineH, maxLines) => {
    const chars = Array.from(String(text || ''));
    const lines = [];
    let line = '';
    chars.forEach((ch) => {
      if (ctx.measureText(line + ch).width > maxW && line) {
        lines.push(line);
        line = ch;
      } else {
        line += ch;
      }
    });
    if (line) lines.push(line);
    lines.slice(0, maxLines).forEach((l, i) => ctx.fillText(l, x, y + i * lineH));
    return Math.min(lines.length, maxLines);
  };

  const makeCanvas = async (card) => {
    const W = 720;
    const H = 960;
    const ratio = 2;
    const canvas = document.createElement('canvas');
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    const ctx = canvas.getContext('2d');
    ctx.scale(ratio, ratio);

    const ink = '#111418';
    const muted = '#5b6472';
    const faint = '#9aa3ad';
    const teal = '#1f6f6b';
    const line = '#e3e6ea';

    ctx.fillStyle = '#f6f7f9';
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = ink;
    ctx.fillRect(0, 0, W, 306);

    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '500 13px "SF Mono", ui-monospace, monospace';
    ctx.fillText('BAILUZHOU · ISLANDER', 56, 78);

    const name = card.name || '成员';
    ctx.fillStyle = '#fff';
    ctx.font = `700 ${name.length > 8 ? 40 : 52}px "Noto Serif SC", "Songti SC", serif`;
    ctx.fillText(name, 56, 158);

    if (card.bio) {
      ctx.fillStyle = 'rgba(255,255,255,0.62)';
      ctx.font = '400 17px "Noto Sans SC", "PingFang SC", sans-serif';
      drawWrap(ctx, card.bio, 56, 204, 400, 26, 2);
    }

    ctx.fillStyle = 'rgba(255,255,255,0.42)';
    ctx.font = '400 13px "SF Mono", ui-monospace, monospace';
    const meta = [
      dateText(card.joined_at) ? 'SINCE ' + dateText(card.joined_at) : '',
      card.joined_days ? 'DAY ' + card.joined_days : '',
    ].filter(Boolean).join('   ·   ');
    if (meta) ctx.fillText(meta, 56, 274);

    // 头像：取不到就画名字第一个字，不挡住出图
    const avaSrc = card.avatar_url
      || (card.mc_id ? 'https://minotar.net/helm/' + encodeURIComponent(card.mc_id) + '/160.png' : '');
    const cx = 584;
    const cy = 150;
    const r = 66;
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.fillStyle = '#e8ebee';
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
    let drew = false;
    if (avaSrc) {
      try {
        const im = await loadImg(avaSrc);
        const size = Math.min(im.width, im.height);
        ctx.drawImage(im, (im.width - size) / 2, (im.height - size) / 2, size, size, cx - r, cy - r, r * 2, r * 2);
        drew = true;
      } catch (e) { /* 用文字兜底 */ }
    }
    if (!drew) {
      ctx.fillStyle = muted;
      ctx.font = '600 46px "Noto Serif SC", "Songti SC", serif';
      ctx.textAlign = 'center';
      ctx.fillText(initialOf(name), cx, cy + 16);
      ctx.textAlign = 'left';
    }
    ctx.restore();

    const s = card.stats || {};
    const stats = [
      [s.posts || 0, '动态'],
      [s.likes || 0, '获赞'],
      [s.comments || 0, '评论'],
      [s.checkins || 0, '累计签到'],
      [s.streak || 0, '连续签到'],
      [s.events || 0, '参与活动'],
    ];
    stats.forEach((row, i) => {
      const col = i % 3;
      const lineNo = Math.floor(i / 3);
      const x = 56 + col * 208;
      const y = 376 + lineNo * 82;
      ctx.fillStyle = ink;
      ctx.font = '700 34px "Noto Serif SC", "Songti SC", serif';
      ctx.fillText(String(row[0]), x, y);
      ctx.fillStyle = faint;
      ctx.font = '400 13px "Noto Sans SC", "PingFang SC", sans-serif';
      ctx.fillText(row[1], x, y + 24);
    });

    ctx.strokeStyle = line;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(56, 566);
    ctx.lineTo(W - 56, 566);
    ctx.stroke();

    ctx.fillStyle = faint;
    ctx.font = '500 12px "SF Mono", ui-monospace, monospace';
    ctx.fillText('BADGES', 56, 606);

    const earned = (card.badges || []).filter((b) => b.earned);
    let bx = 56;
    let by = 646;
    ctx.font = '500 14px "Noto Sans SC", "PingFang SC", sans-serif';
    earned.forEach((b) => {
      const label = b.name;
      const w = ctx.measureText(label).width + 30;
      if (bx + w > W - 56) {
        bx = 56;
        by += 38;
      }
      roundRect(ctx, bx, by - 17, w, 28, 14);
      ctx.strokeStyle = 'rgba(31,111,107,0.28)';
      ctx.stroke();
      ctx.fillStyle = teal;
      ctx.fillText(label, bx + 15, by + 2);
      bx += w + 10;
    });

    const next = (card.badges || []).find((b) => !b.earned);
    if (next) {
      ctx.fillStyle = faint;
      ctx.font = '400 13px "Noto Sans SC", "PingFang SC", sans-serif';
      ctx.fillText('下一枚：' + next.name + '　' + Math.min(next.now || 0, next.need || 1) + '/' + (next.need || 1), 56, by + 62);
    }

    ctx.fillStyle = faint;
    ctx.font = '400 12px "SF Mono", ui-monospace, monospace';
    ctx.fillText('bailuzhou.top', 56, H - 52);
    ctx.textAlign = 'right';
    ctx.fillText(dateText(new Date().toISOString()), W - 56, H - 52);
    ctx.textAlign = 'left';

    return canvas;
  };

  /* ---------- 读取并渲染 ---------- */

  const params = new URLSearchParams(location.search);
  let uid = (params.get('id') || '').trim();
  let me = null;

  const start = async () => {
    if (!cfg.url || !cfg.anonKey) {
      gate('后端还没配置', '等管理员把站点接上数据库再来看。');
      return;
    }

    let st = null;
    if (window.BZAuth) {
      try { st = await window.BZAuth.ready; } catch (e) { st = null; }
    }
    me = (st && st.session) ? st.session.user.id : null;
    if (!uid && me) uid = me;

    if (!uid) {
      gate('这是一张还没写名字的名片', '登录后可以看到自己的名片；朋友的链接里会带上编号。',
        { href: '/main/account/?next=' + encodeURIComponent('/main/islander/'), text: '去登录' });
      return;
    }

    let card = null;
    try {
      card = await rpc('islander_card', { p_user: uid });
    } catch (err) {
      gate('名片还没启用', '管理员跑一下 supabase/phase9.sql，岛民名片就会出现在这里。',
        { href: '/main/community/', text: '先去社区' });
      return;
    }
    if (!card) {
      gate('这张名片还没公开', '要么还没加入白鹭洲，要么链接里的编号不对。',
        { href: '/main/community/', text: '去社区看看' });
      return;
    }

    let posts = [];
    try {
      posts = await api('posts', 'select=id,title,likes,comments&author_id=eq.' +
        encodeURIComponent(uid) + '&status=eq.published&order=created_at.desc&limit=4');
    } catch (e) { /* 读不到就先不显示 */ }

    let code = '';
    if (card.is_self && st && st.client) {
      try {
        const { data } = await st.client.rpc('my_invite_code');
        code = data || '';
      } catch (e) { /* 邀请码读不到不影响名片 */ }
    }

    await render(card, posts || [], code);
  };

  document.addEventListener('click', async (e) => {
    const copy = e.target.closest('[data-copy-card]');
    if (copy) {
      const link = location.origin + '/main/islander/?id=' + encodeURIComponent(uid);
      try {
        await navigator.clipboard.writeText(link);
        toast('名片链接已复制');
      } catch (err) {
        window.prompt('复制这个链接：', link);
      }
      return;
    }

    const save = e.target.closest('[data-save-card]');
    if (save) {
      const card = await rpc('islander_card', { p_user: uid }).catch(() => null);
      if (!card) return;
      const old = save.textContent;
      save.disabled = true;
      save.textContent = '生成中…';
      try {
        const canvas = await makeCanvas(card);
        const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob) throw new Error('no blob');
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'bailuzhou-' + String(card.name || 'islander').replace(/[\\/:*?"<>|]/g, '-') + '.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        toast('名片图已保存');
      } catch (err) {
        toast('生成失败，稍后再试');
      }
      save.disabled = false;
      save.textContent = old;
      return;
    }

    const invite = e.target.closest('[data-copy-invite]');
    if (invite) {
      const code = invite.dataset.copyInvite || '';
      const link = location.origin + '/main/account/?code=' + encodeURIComponent(code);
      try {
        await navigator.clipboard.writeText(link);
        toast('邀请链接已复制');
        invite.textContent = '已复制';
        setTimeout(() => { invite.textContent = '复制链接'; }, 1800);
      } catch (err) {
        window.prompt('复制这个邀请链接：', link);
      }
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
