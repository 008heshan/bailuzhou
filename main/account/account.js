/* ============================================================
   账号页
   1) 没登录 → 登录 / 注册 / 忘记密码
   2) 登录了但没兑换 → 引导兑换 + 改资料
   3) 已激活 → 资料（昵称/头像/改密码）+ 我的投稿
   4) 从重置邮件点回来 → 设置新密码
   ============================================================ */
(() => {
  'use strict';

  const root = document.getElementById('acct');
  const esc = (v) =>
    String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));

  let mode = 'login';        // login | signup | reset
  let avaUrl = '';           // 正在编辑的头像地址（上传后立刻预览）
  let avaTouched = false;    // 用户动过头像就别在重绘时用旧值覆盖回去
  let pwdOpen = false;       // 展开「改密码」
  let postCat = 'daily';     // 编辑投稿时的分类
  let phase9 = false;        // 岛民系统（名片/邀请/签到）是否已启用
  let islanderMsg = '';      // 岛民档案里的就地提示

  const params = new URLSearchParams(location.search);
  const inviteCode = (params.get('code') || '').trim();
  const nextUrl = params.get('next') || '';

  // 点邀请链接来的朋友多半还没账号，直接停在注册这一页
  if (inviteCode) {
    mode = 'signup';
    const lede = document.querySelector('.page-head .lede');
    if (lede) lede.textContent = '朋友邀请你加入白鹭洲。注册并激活后，就可以点赞、评论和投稿了。';
  }

  // 从重置邮件回来：SDK 会把 token 放在 hash 里，这里先记下来再让它清掉
  let recovering = location.search.indexOf('reset=1') >= 0
    || /type=recovery/.test(location.hash);

  const CATS = [
    ['daily', '日常'], ['build', '建筑'], ['land', '景观'],
    ['explore', '探索'], ['create', '创作'],
  ];
  const STATUS_TEXT = { published: '已发布', pending: '待审核', draft: '草稿' };

  const msg = (text, ok) =>
    text ? `<p class="acct-msg${ok ? ' ok' : ''}">${esc(text)}</p>` : '';

  const initialOf = (name) => String(name || '成员').trim().charAt(0) || '·';

  const avaHtml = (url, name) => (url
    ? `<img src="${esc(url)}" alt="" data-fallback="${esc(initialOf(name))}">`
    : esc(initialOf(name)));

  /* 时间显示：和社区那边一个口径 */
  const ago = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const h = Math.floor((Date.now() - d.getTime()) / 3600000);
    if (h < 1) return '刚刚';
    if (h < 24) return h + ' 小时前';
    const days = Math.floor(h / 24);
    if (days === 1) return '昨天';
    if (days < 30) return days + ' 天前';
    return d.getFullYear() + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + String(d.getDate()).padStart(2, '0');
  };

  /* ---------- 登录 / 注册 / 忘记密码 ---------- */

  const loginForm = (err, ok) => `
    ${inviteCode ? `<div class="acct-invite">
      <b>朋友邀请你加入白鹭洲</b>
      <span>邀请码已经填好，注册或登录后会自动用上。</span>
    </div>` : ''}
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
        <input name="nickname" type="text" maxlength="16" placeholder="群里怎么叫你就填什么，之后还能改">
      </label>
      <label class="acct-field"><span>邀请码</span>
        <input name="code" type="text" value="${esc(inviteCode)}" placeholder="没有码可以先空着，登录后再兑换">
      </label>` : ''}
      <button class="btn btn-primary acct-submit" type="submit">${mode === 'login' ? '登录' : '注册'}</button>
    </form>
    <p class="acct-hint">${mode === 'login'
      ? '还没账号？点上面的「注册」。忘了密码可以<a href="#" data-mode="reset">重置</a>。'
      : '注册后需要兑换邀请码才能发言、点赞。'}</p>`;

  const resetForm = (err, ok) => `
    ${msg(err, false)}${msg(ok, true)}
    <form id="resetForm">
      <label class="acct-field"><span>注册用的邮箱</span>
        <input name="email" type="email" autocomplete="email" required placeholder="you@example.com">
      </label>
      <button class="btn btn-primary acct-submit" type="submit">发重置邮件</button>
    </form>
    <p class="acct-hint">邮件里点开链接会回到这一页，直接设新密码。没收到就看一眼垃圾箱。
      <a href="#" data-mode="login">回去登录</a></p>`;

  /* 设置新密码：重置回来、以及登录后主动改，共用一个表单 */
  const pwdForm = (opts) => `
    ${opts && opts.err ? msg(opts.err, false) : ''}
    <p class="acct-msg" id="pwdMsg" hidden></p>
    <form id="pwdForm">
      <label class="acct-field"><span>新密码</span>
        <input name="pwd" type="password" autocomplete="new-password" required minlength="6" placeholder="至少 6 位">
      </label>
      <label class="acct-field"><span>再输一遍</span>
        <input name="pwd2" type="password" autocomplete="new-password" required minlength="6" placeholder="两次要一样">
      </label>
      <button class="btn btn-primary acct-submit" type="submit">保存新密码</button>
    </form>
    ${opts && opts.cancel ? '<button class="btn btn-ghost acct-submit" id="pwdCancel" type="button" style="margin-top:10px">取消</button>' : ''}`;

  const recoveryView = (state, err) => `
    <div class="acct-who">
      <span class="avatar acct-who-ava">${esc(initialOf((state.profile && state.profile.nickname) || '成员'))}</span>
      <div>
        <b>设置新密码</b>
        <small>${esc(state.session.user.email || '')}</small>
      </div>
    </div>
    <p class="acct-hint" style="margin:0 0 14px">链接是有效的，设一个新密码就能继续用了。</p>
    ${pwdForm({ err })}`;

  /* ---------- 资料编辑：昵称 + 头像，两个状态共用 ---------- */

  const profileBlock = (state) => {
    const name = (state.profile && state.profile.nickname) || '成员';
    const url = avaUrl;
    return `
      <div class="acct-sep">资料</div>
      <form id="profileForm">
        <label class="acct-field"><span>昵称</span>
          <input name="nickname" type="text" maxlength="16" value="${esc(name)}" placeholder="最多 16 个字">
        </label>
        ${phase9 ? `
        <label class="acct-field"><span>一句话介绍</span>
          <input name="bio" type="text" maxlength="60" value="${esc((state.profile && state.profile.bio) || '')}" placeholder="名片上显示，一句话就够">
        </label>
        <label class="acct-field"><span>正版 ID</span>
          <input name="mc_id" type="text" maxlength="32" value="${esc((state.profile && state.profile.mc_id) || '')}" placeholder="填了名片会用皮肤头像">
        </label>` : ''}
        <div class="acct-field">
          <span>头像</span>
          <div class="acct-ava-row">
            <span class="avatar${url ? ' has-skin' : ''} acct-ava" id="avaPrev">${avaHtml(url, name)}</span>
            <button class="btn btn-ghost acct-mini" type="button" id="avaPick">上传图片</button>
            <button class="acct-clear" type="button" id="avaClear"${url ? '' : ' hidden'}>用文字</button>
            <input type="file" id="avaFile" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" hidden>
          </div>
          <p class="acct-hint">不传图就显示昵称的第一个字。图会自动缩到 1920 以内。</p>
          <p class="acct-hint" id="avaMsg" hidden></p>
        </div>
        <button class="btn btn-primary acct-submit" type="submit" id="profileSave">保存资料</button>
      </form>
      <button class="acct-clear acct-pwd-link" id="pwdBtn" type="button">修改密码</button>`;
  };

  /* ---------- 我的投稿 ---------- */

  const myPostsBlock = () => `
    <div class="acct-sep">我的投稿</div>
    <div class="acct-posts" id="myPosts"><p class="acct-hint">读取中…</p></div>`;

  const memberView = (state, err, ok) => {
    const name = (state.profile && state.profile.nickname) || '成员';
    const email = state.session.user.email || '';
    return `
      <div class="acct-who">
        <span class="avatar${avaUrl ? ' has-skin' : ''} acct-who-ava">${avaHtml(avaUrl, name)}</span>
        <div>
          <b>${esc(name)}</b>
          <small>${esc(email)}</small>
        </div>
        <span class="acct-state on">已激活</span>
      </div>
      ${msg(err, false)}${msg(ok, true)}
      <p class="acct-hint">可以点赞、评论和投稿了。投稿会先进审核队列。</p>
      ${profileBlock(state)}
      ${myPostsBlock()}
      <a class="btn btn-ghost acct-submit" href="/main/community/" style="margin-top:16px">去社区 →</a>
      <button class="btn btn-ghost acct-submit" id="logoutBtn" type="button" style="margin-top:10px">退出登录</button>`;
  };

  const pendingView = (state, err, ok) => {
    const name = (state.profile && state.profile.nickname) || '成员';
    return `
      <div class="acct-who">
        <span class="avatar${avaUrl ? ' has-skin' : ''} acct-who-ava">${avaHtml(avaUrl, name)}</span>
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
          <input name="code" type="text" required value="${esc(inviteCode)}" placeholder="例如 BAILUZHOU-2026">
        </label>
        <button class="btn btn-primary acct-submit" type="submit">兑换</button>
      </form>
      ${profileBlock(state)}
      <button class="btn btn-ghost acct-submit" id="logoutBtn" type="button" style="margin-top:10px">退出登录</button>`;
  };

  /* ---------- 资料编辑的交互 ---------- */

  const bindProfile = () => {
    const form = document.getElementById('profileForm');
    if (!form) return;

    const name = () => (window.BZAuth.state.profile && window.BZAuth.state.profile.nickname) || '成员';
    const prev = document.getElementById('avaPrev');
    const pick = document.getElementById('avaPick');
    const file = document.getElementById('avaFile');
    const clear = document.getElementById('avaClear');
    const avaMsg = document.getElementById('avaMsg');

    /* 头像相关的提示就地写，不整块重绘——重绘会把刚选的图冲掉 */
    const avaSay = (text) => {
      if (!avaMsg) return;
      avaMsg.textContent = text;
      avaMsg.hidden = !text;
    };

    const paint = () => {
      if (prev) prev.innerHTML = avaHtml(avaUrl, name());
      document.querySelectorAll('.acct-who-ava').forEach((el) => {
        el.innerHTML = avaHtml(avaUrl, name());
      });
      if (clear) clear.hidden = !avaUrl;
    };
    paint();

    if (pick && file) {
      pick.addEventListener('click', () => { file.value = ''; file.click(); });
      file.addEventListener('change', async () => {
        const f = file.files && file.files[0];
        if (!f) return;
        const st = window.BZAuth.state;
        if (!window.BZUpload || !st.client) { avaSay('上传组件没加载，刷新试试。'); return; }
        const old = pick.textContent;
        pick.disabled = true;
        pick.textContent = '上传中…';
        try {
          const { url } = await window.BZUpload.upload(st.client, f);
          avaUrl = url;
          avaTouched = true;
          paint();
          avaSay('图片传好了，点「保存资料」才生效。');
        } catch (err) {
          avaSay(window.BZUpload.hint(err));
        }
        pick.disabled = false;
        pick.textContent = old;
      });
    }

    if (clear) {
      clear.addEventListener('click', () => {
        avaUrl = '';
        avaTouched = true;
        paint();
        avaSay('改成文字头像了，点「保存资料」才生效。');
      });
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const btn = document.getElementById('profileSave');
      const nick = form.elements.nickname.value;
      const patch = { nickname: nick, avatar_url: avaUrl };
      if (phase9) {
        patch.bio = form.elements.bio ? form.elements.bio.value : '';
        patch.mc_id = form.elements.mc_id ? form.elements.mc_id.value : '';
      }
      btn.disabled = true;
      btn.textContent = '保存中…';
      try {
        await window.BZAuth.updateProfile(patch);
        avaTouched = false;
        render('资料已更新。');
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '保存资料';
        flash(err.message);
      }
    });

    const pwdBtn = document.getElementById('pwdBtn');
    if (pwdBtn) {
      pwdBtn.addEventListener('click', () => { pwdOpen = true; render(); });
    }
  };

  /* 设置新密码 / 改密码 */
  const bindPassword = () => {
    const form = document.getElementById('pwdForm');
    if (!form) return;

    const cancel = document.getElementById('pwdCancel');
    if (cancel) cancel.addEventListener('click', () => { pwdOpen = false; render(); });

    const pwdSay = (text) => {
      const el = document.getElementById('pwdMsg');
      if (!el) return;
      el.textContent = text || '';
      el.hidden = !text;
    };

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const p1 = String(form.elements.pwd.value || '');
      const p2 = String(form.elements.pwd2.value || '');
      if (p1.length < 6) { pwdSay('密码至少 6 位。'); return; }
      if (p1 !== p2) { pwdSay('两次输的不一样。'); return; }
      pwdSay('');

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      btn.textContent = '保存中…';
      try {
        await window.BZAuth.updatePassword(p1);
        recovering = false;
        pwdOpen = false;
        try { history.replaceState(null, '', '/main/account/'); } catch (err) { /* 忽略 */ }
        render('密码改好了。');
      } catch (err) {
        btn.disabled = false;
        btn.textContent = '保存新密码';
        pwdSay(err.message);
      }
    });
  };

  /* ---------- 我的投稿：列出 / 改 / 撤 ---------- */

  const bindMyPosts = async () => {
    const box = document.getElementById('myPosts');
    if (!box || !window.BZAuth) return;
    const st = window.BZAuth.state;
    if (!st.session) return;

    const load = async () => {
      box.innerHTML = '<p class="acct-hint">读取中…</p>';
      let rows = [];
      try {
        const res = await st.client
          .from('posts')
          .select('id,title,body,category,cover_url,status,created_at')
          .eq('author_id', st.session.user.id)
          .order('created_at', { ascending: false });
        if (res.error) throw res.error;
        rows = res.data || [];
      } catch (err) {
        box.innerHTML = `<p class="acct-hint">读不到你的投稿：${esc(err.message)}</p>`;
        return;
      }

      if (!rows.length) {
        box.innerHTML = '<p class="acct-hint">还没投过稿。去社区点右上角「＋ 发布」写一条。</p>';
        return;
      }

      box.innerHTML = rows.map((r) => {
        const canEdit = r.status === 'pending' || r.status === 'draft';
        return `<div class="ap-row" data-id="${esc(r.id)}">
          <div class="ap-main">
            <b>${esc(r.title || '（无标题）')}</b>
            <small>${esc(STATUS_TEXT[r.status] || r.status)} · ${esc(ago(r.created_at))}</small>
          </div>
          <div class="ap-ops">
            ${r.status === 'published' ? `<a href="/main/p/?id=${esc(r.id)}" target="_blank" rel="noopener">看</a>` : ''}
            ${canEdit ? '<button data-edit-post type="button">编辑</button>' : ''}
            <button class="danger" data-del-post type="button">${r.status === 'published' ? '撤回' : '删除'}</button>
          </div>
        </div>`;
      }).join('');

      box.querySelectorAll('.ap-row').forEach((row) => {
        const data = rows.find((r) => r.id === row.dataset.id);
        const edit = row.querySelector('[data-edit-post]');
        const del = row.querySelector('[data-del-post]');

        if (edit) edit.addEventListener('click', () => editor(data));
        if (del) del.addEventListener('click', async () => {
          const word = data.status === 'published' ? '撤回' : '删除';
          const tail = data.status === 'published' ? '撤回后会从社区里消失，也找不回来了。' : '';
          if (!confirm(`确定${word}「${data.title || '这一条'}」？${tail}`)) return;
          const { error } = await st.client.from('posts').delete().eq('id', data.id);
          if (error) { flash('没成功：' + error.message); return; }
          render(word === '撤回' ? '已撤回。' : '已删除。');
        });
      });
    };

    const editor = (row) => {
      postCat = row.category || 'daily';
      box.innerHTML = `
        <form class="acct-post-form" id="postForm">
          <label class="acct-field"><span>标题</span>
            <input name="title" type="text" maxlength="60" required value="${esc(row.title || '')}">
          </label>
          <div class="acct-field">
            <span>分类</span>
            <div class="pm-cats">
              ${CATS.map(([v, l]) => `<button type="button" class="chip${v === postCat ? ' is-on' : ''}" data-cat="${v}">${l}</button>`).join('')}
            </div>
          </div>
          <label class="acct-field"><span>正文</span>
            <textarea name="body" rows="9" placeholder="图片可以插进正文里">${esc(row.body || '')}</textarea>
          </label>
          <div class="acct-post-bar">
            <button class="btn btn-ghost acct-mini" type="button" id="postImg">插入图片</button>
            <span class="acct-hint" style="margin:0">插进去的位置就是显示的位置</span>
            <input type="file" id="postImgFile" accept="image/*" hidden>
          </div>
          <label class="acct-field"><span>封面图（可选）</span>
            <input name="cover_url" type="text" value="${esc(row.cover_url || '')}" placeholder="留空就没有封面">
          </label>
          <p class="acct-msg" id="postMsg" hidden></p>
          <div class="acct-post-actions">
            <button class="btn btn-ghost" type="button" id="postCancel">取消</button>
            <button class="btn btn-primary" type="submit" id="postSave">保存修改</button>
          </div>
          <p class="acct-hint">改完还是待审核状态，管理员重新过一遍才会出现。</p>
        </form>`;

      const form = document.getElementById('postForm');
      const ta = form.elements.body;
      const postSay = (text) => {
        const el = document.getElementById('postMsg');
        if (!el) return;
        el.textContent = text || '';
        el.hidden = !text;
      };

      form.querySelectorAll('.pm-cats .chip').forEach((c) => {
        c.addEventListener('click', () => {
          postCat = c.dataset.cat;
          form.querySelectorAll('.pm-cats .chip').forEach((x) => x.classList.toggle('is-on', x === c));
        });
      });

      document.getElementById('postCancel').addEventListener('click', () => load());

      const imgBtn = document.getElementById('postImg');
      const imgFile = document.getElementById('postImgFile');
      imgBtn.addEventListener('click', () => { imgFile.value = ''; imgFile.click(); });
      imgFile.addEventListener('change', async () => {
        const f = imgFile.files && imgFile.files[0];
        if (!f || !window.BZUpload) return;
        const old = imgBtn.textContent;
        imgBtn.disabled = true;
        imgBtn.textContent = '上传中…';
        try {
          const { url, name } = await window.BZUpload.upload(st.client, f);
          const alt = String(name || '').replace(/\.[^.]+$/, '') || '图片';
          const snippet = `\n\n![${alt}](${url})\n\n`;
          const at = ta.selectionStart || ta.value.length;
          ta.value = ta.value.slice(0, at) + snippet + ta.value.slice(at);
          ta.selectionStart = ta.selectionEnd = at + snippet.length;
        } catch (err) {
          postSay(window.BZUpload.hint(err));
        }
        imgBtn.disabled = false;
        imgBtn.textContent = old;
      });

      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = form.elements.title.value.trim();
        const body = ta.value.trim();
        if (!title || !body) { postSay('标题和正文都不能空着。'); return; }
        const btn = document.getElementById('postSave');
        btn.disabled = true;
        btn.textContent = '保存中…';
        const { error } = await st.client.from('posts').update({
          title,
          body,
          category: postCat,
          cover_url: form.elements.cover_url.value.trim() || null,
        }).eq('id', row.id);
        if (error) {
          btn.disabled = false;
          btn.textContent = '保存修改';
          postSay('没保存成功：' + error.message);
          return;
        }
        render('改好了，还是待审状态。');
      });
    };

    load();
  };

  /* ---------- 岛民档案 / 邀请朋友 ---------- */

  const badgeChip = (b) => `<span class="mini-badge${b.earned ? ' is-on' : ''}" title="${esc(b.desc || '')}">${esc(b.name)}</span>`;

  const bindIslander = async () => {
    if (!phase9) return;
    const mini = document.getElementById('islanderMini');
    const invite = document.getElementById('inviteCard');
    if (!mini && !invite) return;

    const st = window.BZAuth.state;
    if (!st.session || !st.client) return;

    let card = null;
    let code = '';
    try {
      const [c, k] = await Promise.all([
        st.client.rpc('islander_card'),
        st.client.rpc('my_invite_code'),
      ]);
      if (c.error) throw c.error;
      card = c.data;
      if (!k.error) code = k.data || '';
    } catch (err) {
      if (mini) mini.innerHTML = `<p class="acct-hint">岛民档案读取失败：${esc(err.message || '稍后再试')}</p>`;
      if (invite) invite.innerHTML = '<p class="acct-hint">邀请码暂时读不到。</p>';
      return;
    }
    if (!card) return;

    const s = card.stats || {};
    const earned = (card.badges || []).filter((b) => b.earned);
    const next = (card.badges || []).find((b) => !b.earned);

    if (mini) {
      mini.innerHTML = `
        ${islanderMsg ? `<p class="acct-msg ok">${esc(islanderMsg)}</p>` : ''}
        <div class="mini-stats">
          <div><b>${s.posts || 0}</b><span>动态</span></div>
          <div><b>${s.likes || 0}</b><span>获赞</span></div>
          <div><b>${s.streak || 0}</b><span>连续签到</span></div>
          <div><b>${card.joined_days || 0}</b><span>加入天数</span></div>
        </div>
        <div class="mini-badges">
          ${earned.map(badgeChip).join('')}
          ${next ? `<span class="mini-badge is-next">下一枚 ${esc(next.name)} ${Math.min(next.now || 0, next.need || 1)}/${next.need || 1}</span>` : ''}
        </div>
        <div class="mini-actions">
          <button class="btn btn-ghost acct-mini" type="button" data-acct-checkin
            ${(s.streak || 0) > 0 ? 'disabled' : ''}>${(s.streak || 0) > 0 ? '今天已签到' : '签到'}</button>
          <a class="btn btn-ghost acct-mini" href="/main/islander/?id=${esc(st.session.user.id)}">看名片</a>
        </div>`;
    }

    if (invite) {
      const link = location.origin + '/main/account/?code=' + encodeURIComponent(code);
      invite.innerHTML = code
        ? `<div class="invite-row"><code>${esc(code)}</code>
             <button class="acct-clear" type="button" data-copy-invite>复制链接</button>
           </div>
           <p class="acct-hint">朋友点开链接注册，邀请码会自动填好。已经带进来 ${s.invites || 0} 位。</p>
           <p class="acct-msg" id="inviteMsg" hidden></p>`
        : '<p class="acct-hint">邀请码暂时读不到。</p>';

      const btn = invite.querySelector('[data-copy-invite]');
      if (btn && code) {
        btn.addEventListener('click', async () => {
          try {
            await navigator.clipboard.writeText(link);
            const m = document.getElementById('inviteMsg');
            if (m) {
              m.textContent = '邀请链接已复制，发给朋友就行。';
              m.hidden = false;
            }
            btn.textContent = '已复制';
            setTimeout(() => { btn.textContent = '复制链接'; }, 1800);
          } catch (err) {
            window.prompt('复制这个邀请链接：', link);
          }
        });
      }
    }

    islanderMsg = '';
  };

  document.addEventListener('click', async (e) => {
    const btn = e.target.closest('[data-acct-checkin]');
    if (!btn || !window.BZAuth || !phase9) return;
    const st = window.BZAuth.state;
    if (!st.session || !st.client) return;

    btn.disabled = true;
    btn.textContent = '签到中…';
    try {
      const { data, error } = await st.client.rpc('check_in');
      if (error) throw error;
      islanderMsg = data && data.streak ? `签到成功，连续 ${data.streak} 天。` : '签到成功。';
      await bindIslander();
    } catch (err) {
      islanderMsg = '签到没成功：' + (err.message || '稍后再试');
      await bindIslander();
    }
  });

  /* ---------- 登录 / 兑换 / 退出 ---------- */

  const bind = () => {
    root.querySelectorAll('[data-mode]').forEach((b) => {
      b.addEventListener('click', (e) => {
        e.preventDefault();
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

          // 从邀请链接进来的：登录后自动兑换，不用再找一遍码
          let redeemErr = '';
          if (inviteCode && !window.BZAuth.isMember()) {
            try {
              await window.BZAuth.redeem(inviteCode);
            } catch (err) {
              redeemErr = err.message;
            }
          }

          render();
          if (redeemErr) {
            flash(redeemErr);
          } else if (/^\/(?!\/)/.test(nextUrl)) {
            location.href = nextUrl;
          }
        } catch (err) {
          btn.disabled = false;
          btn.textContent = mode === 'login' ? '登录' : '注册';
          flash(err.message);
        }
      });
    }

    const reset = document.getElementById('resetForm');
    if (reset) {
      reset.addEventListener('submit', async (e) => {
        e.preventDefault();
        const btn = reset.querySelector('button[type="submit"]');
        const email = String(new FormData(reset).get('email') || '').trim();
        if (!email) return;
        btn.disabled = true;
        btn.textContent = '发送中…';
        try {
          await window.BZAuth.resetPassword(email);
          render('重置邮件发出去了，去邮箱点链接。没收到就看看垃圾箱。');
        } catch (err) {
          btn.disabled = false;
          btn.textContent = '发重置邮件';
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

    bindProfile();
    bindPassword();
    bindMyPosts();

    const out = document.getElementById('logoutBtn');
    if (out) {
      out.addEventListener('click', async () => {
        await window.BZAuth.logout();
        mode = 'login';
        avaUrl = '';
        avaTouched = false;
        pwdOpen = false;
        render();
      });
    }
  };

  /* ---------- 右栏指引：按登录态换内容（静态兜底是游客版） ---------- */

  const guideEl = document.getElementById('acctGuide');
  const inviteEl = document.getElementById('acctInvite');

  const guideGuest = `
    <div class="acct-side-kicker">JOIN · 怎么加入</div>
    <ol class="acct-steps">
      <li><b>注册账号</b><span>邮箱加密码就行，一分钟的事</span></li>
      <li><b>${inviteCode ? '邀请码已就绪' : '兑换邀请码'}</b><span>${inviteCode ? '注册后会自动用上，不用再找' : '没码的话，找群里要一个'}</span></li>
      <li><b>成为成员</b><span>点赞、评论、投稿全都开放</span></li>
    </ol>`;

  const guidePending = `
    <div class="acct-side-kicker">ALMOST · 就差一步</div>
    <ol class="acct-steps">
      <li><b>账号已就绪</b><span>注册这一步已经完成了</span></li>
      <li><b>填一个邀请码</b><span>在左边那张卡里填，没码找群里要</span></li>
      <li><b>马上能发言</b><span>点赞、评论、投稿全都开放</span></li>
    </ol>`;

  const guideMember = (st) => `
    <div class="acct-side-head">
      <div class="acct-side-kicker">ISLANDER · 岛民档案</div>
      <a class="acct-side-link" href="/main/islander/?id=${esc(st.session.user.id)}">完整名片 →</a>
    </div>
    <div class="islander-mini" id="islanderMini"><p class="acct-hint">读取中…</p></div>`;

  const paintGuide = () => {
    if (!guideEl) return;
    const api = window.BZAuth;
    if (api.configured === false) {
      guideEl.hidden = true;
      if (inviteEl) inviteEl.hidden = true;
      return;
    }
    const st = api.state;

    if (!st.session) {
      guideEl.hidden = false;
      guideEl.innerHTML = guideGuest;
      if (inviteEl) inviteEl.hidden = true;
    } else if (!api.isMember()) {
      guideEl.hidden = false;
      guideEl.innerHTML = guidePending;
      if (inviteEl) inviteEl.hidden = true;
    } else if (!phase9) {
      // 岛民系统没启用时，不再摆那张「你的账号」说明卡
      guideEl.hidden = true;
      guideEl.innerHTML = '';
      if (inviteEl) inviteEl.hidden = true;
    } else {
      guideEl.hidden = false;
      guideEl.innerHTML = guideMember(st);
      if (inviteEl) inviteEl.hidden = false;
    }
  };

  /* ---------- 渲染 ---------- */

  let pendingMsg = '';
  const flash = (text, ok) => {
    pendingMsg = text;
    render();
    if (ok) pendingMsg = '';
  };

  const render = (okText) => {
    const st = window.BZAuth.state;
    // 注意：匿名访问时 client 是 null（SDK 还没下载），这不等于没配置
    if (window.BZAuth.configured === false) {
      root.innerHTML = `<div class="acct-card"><p class="acct-hint">后端没配置，账号功能暂时不可用。</p></div>`;
      return;
    }
    if (st.session) {
      // 没动过头像就跟服务端那份保持一致，动过就别覆盖
      if (!avaTouched) avaUrl = (st.profile && st.profile.avatar_url) || '';
    }

    if (recovering && st.session) {
      root.innerHTML = `<div class="acct-card">${recoveryView(st, pendingMsg)}</div>`;
    } else if (!st.session) {
      root.innerHTML = `<div class="acct-card">${mode === 'reset'
        ? resetForm(pendingMsg, okText)
        : loginForm(pendingMsg, okText)}</div>`;
    } else if (pwdOpen) {
      root.innerHTML = `<div class="acct-card">
        ${msg(pendingMsg, false)}${msg(okText, true)}
        <div class="acct-sep" style="margin-top:0;border-top:0;padding-top:0">修改密码</div>
        ${pwdForm({ cancel: true })}
      </div>`;
    } else if (!window.BZAuth.isMember()) {
      root.innerHTML = `<div class="acct-card">${pendingView(st, pendingMsg, okText)}</div>`;
    } else {
      root.innerHTML = `<div class="acct-card">${memberView(st, pendingMsg, okText)}</div>`;
    }
    pendingMsg = '';
    bind();
    paintGuide();
    bindIslander();
  };

  if (!window.BZAuth) {
    root.innerHTML = `<div class="acct-card"><p class="acct-hint">脚本没加载成功，刷新试试。</p></div>`;
    return;
  }

  // 岛民系统是 phase9 才有的；先探一下，没启用就把相关区块藏起来
  const detectPhase9 = async () => {
    const st = window.BZAuth.state;
    if (!st.session || !st.client) { phase9 = false; return; }
    try {
      const { error } = await st.client.rpc('islander_card');
      phase9 = !error;
    } catch (e) {
      phase9 = false;
    }
  };

  window.BZAuth.ready.then(async () => {
    const st = window.BZAuth.state;
    avaUrl = (st.profile && st.profile.avatar_url) || '';

    await detectPhase9();
    render();
    window.BZAuth.onChange(async (s) => {
      if (!s.client) return;
      await detectPhase9();
      render();
    });
  });
})();
