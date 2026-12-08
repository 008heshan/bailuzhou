/* ============================================================
   加入页 · 报名表
   不用登录也能投：写进 public.applications，只有管理员能看。

   防刷：
     1. 蜜罐字段：真人看不见也不会填，机器人会填满 → 直接当成功，不写库
     2. 填写时长：打开页面 4 秒内提交的不认（服务端再校验一次）
     3. 冷却：同一个浏览器 60 秒只能交一次
     4. 服务端：/api/join 再做字段校验、IP 限流和写入，前端校验只是第一道
   ============================================================ */
(() => {
  'use strict';

  const form = document.getElementById('joinForm');
  if (!form) return;

  const msgEl = document.getElementById('joinMsg');
  const btn = document.getElementById('joinSubmit');
  const alt = document.getElementById('joinAlt');

  const COOL_KEY = 'bz:applyAt';
  const COOL_MS = 60 * 1000;
  const MIN_FILL_MS = 4000;
  const mountedAt = Date.now();

  const say = (text, ok) => {
    if (!msgEl) return;
    msgEl.textContent = text;
    msgEl.classList.toggle('ok', !!ok);
    msgEl.hidden = false;
  };

  /* 后台要是配了群链接（站点文案 → 加入页 → 报名卡 → 群链接），就露出来当备选 */
  const exposeGroupLink = () => {
    if (!alt) return;
    const href = alt.getAttribute('href');
    if (href && href !== '#' && /^(https?:|#)/.test(href)) alt.hidden = false;
  };
  setTimeout(exposeGroupLink, 800);
  document.addEventListener('bz:render', exposeGroupLink);

  const submit = async (payload) => {
    const res = await fetch('/api/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) return;
    let data = null;
    try { data = await res.json(); } catch (err) { data = null; }
    const error = new Error((data && data.error) || ('HTTP ' + res.status));
    error.status = res.status;
    error.code = data && data.error;
    throw error;
  };

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fd = new FormData(form);

    // 1. 蜜罐：填了就当机器人，假装成功，不落库也不报错
    if (String(fd.get('website') || '').trim()) {
      say('收到了。我们会加你，聊两句再决定接下来怎么走。', true);
      return;
    }

    // 2. 打开就点提交的，基本上不是人
    if (Date.now() - mountedAt < MIN_FILL_MS) {
      say('别急，把想做的事写清楚再交。', false);
      return;
    }

    // 3. 同一个浏览器 60 秒一次
    let last = 0;
    try { last = Number(localStorage.getItem(COOL_KEY)) || 0; } catch (err) { /* 隐私模式 */ }
    if (Date.now() - last < COOL_MS) {
      const left = Math.ceil((COOL_MS - (Date.now() - last)) / 1000);
      say(`刚交过一份了，${left} 秒后再试。`, false);
      return;
    }

    const name = String(fd.get('name') || '').trim();
    const mcId = String(fd.get('mc_id') || '').trim();
    const contact = String(fd.get('contact') || '').trim();
    const about = String(fd.get('about') || '').trim();

    if (!name) { say('至少留个称呼，不然我们不知道找谁。', false); form.elements.name.focus(); return; }
    if (!contact) { say('留个联系方式，不然报完也找不到你。', false); form.elements.contact.focus(); return; }

    btn.disabled = true;
    btn.textContent = '提交中…';
    try {
      await submit({
        name,
        mc_id: mcId || null,
        contact,
        about: about || null,
        website: '',
        elapsed: Date.now() - mountedAt,
      });
      try { localStorage.setItem(COOL_KEY, String(Date.now())); } catch (err) { /* 忽略 */ }
      form.reset();
      say('收到了。我们会加你，聊两句再决定接下来怎么走。', true);
      btn.textContent = '已提交';
      setTimeout(() => { btn.disabled = false; btn.textContent = '再报一个'; }, 2400);
    } catch (err) {
      btn.disabled = false;
      btn.textContent = '提交报名';
      if (err.status === 429) {
        say('刚交过一份了，过一会儿再试。', false);
      } else if (err.code === 'too_fast') {
        say('别急，把想做的事写清楚再交。', false);
      } else if (err.code === 'bad_mc_id') {
        say('游戏 ID 只能填 3–16 位字母、数字或下划线。', false);
      } else if (err.status === 400) {
        say('信息没有填完整，检查一下再交。', false);
      } else {
        say('暂时没提交成功，稍后再试；也可以先加群说一声。', false);
      }
    }
  });
})();
