/* ============================================================
   账号页：三种状态
   1) 没登录 → 登录 / 注册（注册带邀请码）
   2) 登录了但没兑换 → 引导兑换
   3) 已激活 → 资料 + 退出
   ============================================================ */
(() => {
  'use strict';

  const root = document.getElementById('acct');
  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  let mode = 'login';

  const msg = (text, ok) =>
    text ? `<p class="acct-msg${ok ? ' ok' : ''}">${esc(text)}</p>` : '';

  const loginForm = (err, ok) => `
    <div class="acct-tabs">
      <button class="acct-tab ${mode === 'login' ? 'is-on' : ''}" data-mode="login" type="button">登录</button>
      <button class="acct-tab ${mode === 'signup' ? 'is-on' : ''}" data-mode="signup" type="button">注册</button>
    </div>
    ${msg(err, false)}${msg(ok, true)}
    <form id="acctForm">
      <label class="acct-field"><span>邮箱</span>
        <input name="email" type="email" autocomplete="email" required placeholder="you@example.com">
      </label>
      <label class="acct-field"><span>密码</span>
        <input name="password" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" required minlength="6" placeholder="至少 6 位">
      </label>
      ${mode === 'signup' ? `
      <label class="acct-field"><span>昵称</span>
        <input name="nickname" type="text" maxlength="16" placeholder="群里怎么叫你就填什么">
      </label>
      <label class="acct-field"><span>邀请码</span>
        <input name="code" type="text" placeholder="没有码可以先空着，登录后再兑换">
      </label>` : ''}
      <button class="btn btn-primary acct-submit" type="submit">${mode === 'login' ? '登录' : '注册'}</button>
    </form>
    <p class="acct-hint">${mode === 'login'
      ? '还没账号？点上面的「注册」。'
      : '注册后需要兑换邀请码才能发言、点赞。'}</p>`;

  const memberView = (state) => {
    const name = (state.profile && state.profile.nickname) || '成员';
    const email = state.session.user.email || '';
    return `
      <div class="acct-who">
        <span class="avatar">${esc(name.charAt(0))}</span>
        <div>
          <b>${esc(name)}</b>
          <small>${esc(email)}</small>
        </div>
        <span class="acct-state on">已激活</span>
      </div>
      <p class="acct-hint">可以点赞、投稿和评论了。投稿会先进审核队列。</p>
      <a class="btn btn-ghost acct-submit" href="/community/" style="margin-top:16px">去社区 →</a>
      <button class="btn btn-ghost acct-submit" id="logoutBtn" type="button" style="margin-top:10px">退出登录</button>`;
  };

  const pendingView = (state, err, ok) => {
    const name = (state.profile && state.profile.nickname) || '成员';
    return `
      <div class="acct-who">
        <span class="avatar">${esc(name.charAt(0))}</span>
        <div>
          <b>${esc(name)}</b>
          <small>${esc(state.session.user.email || '')}</small>
        </div>
        <span class="acct-state">待激活</span>
      </div>
      ${msg(err, false)}${msg(ok, true)}
      <p class="acct-hint" style="margin:0 0 14px">账号注册好了，还差一步：填一个邀请码才能发言。</p>
      <form id="codeForm">
        <label class="acct-field"><span>邀请码</span>
          <input name="code" type="text" required placeholder="例如 BAILUZHOU-2026">
        </label>
        <button class="btn btn-primary acct-submit" type="submit">兑换</button>
      </form>
      <button class="btn btn-ghost acct-submit" id="logoutBtn" type="button" style="margin-top:10px">退出登录</button>`;
  };

  const bind = () => {
    root.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', () => {
        mode = b.dataset.mode;
        render();
      });
    });

    const form = document.getElementById('acctForm');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = form.querySelector('button[type="submit"]');
        const fd = new FormData(form);
        const email = String(fd.get('email') || '').trim();
        const password = String(fd.get('password') || '');
        const nickname = String(fd.get('nickname') || '').trim();
        const code = String(fd.get('code') || '').trim();

        btn.disabled = true;
        btn.textContent = '处理中…';
        try {
          if (mode === 'login') {
            await window.BZAuth.login(email, password);
          } else {
            await window.BZAuth.signup(email, password, nickname);
            if (code) await window.BZAuth.redeem(code);
          }
          render();
        } catch (err) {
          btn.disabled = false;
          btn.textContent = mode === 'login' ? '登录' : '注册';
          flash(err.message);
        }
      });
    }

    const codeForm = document.getElementById('codeForm');
    if (codeForm) {
      codeForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = codeForm.querySelector('button[type="submit"]');
        const code = String(new FormData(codeForm).get('code') || '').trim();
        btn.disabled = true;
        btn.textContent = '兑换中…';
        try {
          await window.BZAuth.redeem(code);
          render('邀请码生效了，可以发言了。');
        } catch (err) {
          btn.disabled = false;
          btn.textContent = '兑换';
          flash(err.message);
        }
      });
    }

    const out = document.getElementById('logoutBtn');
    if (out) {
      out.addEventListener('click', async () => {
        await window.BZAuth.logout();
        mode = 'login';
        render();
      });
    }
  };

  let pendingMsg = '';
  const flash = (text, ok) => {
    pendingMsg = text;
    render();
    if (ok) pendingMsg = '';
  };

  const render = (okText) => {
    const st = window.BZAuth.state;
    if (!st.client) {
      root.innerHTML = `<div class="acct-card"><p class="acct-hint">后端没配置，账号功能暂时不可用。</p></div>`;
      return;
    }
    if (!st.session) {
      root.innerHTML = `<div class="acct-card">${loginForm(pendingMsg, okText)}</div>`;
    } else if (!window.BZAuth.isMember()) {
      root.innerHTML = `<div class="acct-card">${pendingView(st, pendingMsg, okText)}</div>`;
    } else {
      root.innerHTML = `<div class="acct-card">${memberView(st)}</div>`;
    }
    pendingMsg = '';
    bind();
  };

  if (!window.BZAuth) {
    root.innerHTML = `<div class="acct-card"><p class="acct-hint">脚本没加载成功，刷新试试。</p></div>`;
    return;
  }

  window.BZAuth.ready.then(() => {
    render();
    window.BZAuth.onChange((st) => {
      if (st.client) render();
    });
  });
})();
