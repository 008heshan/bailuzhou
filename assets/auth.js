/* ============================================================
   白鹭洲 · 账号
   登录 / 注册 / 兑换邀请码 / 当前用户
   SDK 按需加载，只在这一页和需要写数据的页面才拉。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  if (!cfg.url || !cfg.anonKey) {
    window.BZAuth = { ready: Promise.resolve(null), unavailable: true };
    return;
  }

  let clientPromise = null;

  const getClient = () => {
    if (clientPromise) return clientPromise;
    clientPromise = new Promise((resolve, reject) => {
      const make = () => {
        try {
          resolve(
            window.supabase.createClient(cfg.url, cfg.anonKey, {
              auth: { persistSession: true, autoRefreshToken: true },
            })
          );
        } catch (e) {
          reject(e);
        }
      };
      if (window.supabase) return make();
      const s = document.createElement('script');
      s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
      s.onload = make;
      s.onerror = () => reject(new Error('sdk-load-failed'));
      document.head.appendChild(s);
    });
    return clientPromise;
  };

  const listeners = [];

  const state = {
    client: null,
    session: null,
    profile: null,
  };

  const emit = () => listeners.forEach((fn) => {
    try { fn(state); } catch (e) { /* 忽略单个监听器报错 */ }
  });

  const loadProfile = async () => {
    if (!state.session) {
      state.profile = null;
      return null;
    }
    const { data, error } = await state.client
      .from('profiles')
      .select('id, nickname, invited')
      .eq('id', state.session.user.id)
      .maybeSingle();
    state.profile = error ? null : data;
    return state.profile;
  };

  const refresh = async () => {
    const { data } = await state.client.auth.getSession();
    state.session = data.session || null;
    await loadProfile();
    emit();
    return state;
  };

  const ready = (async () => {
    try {
      state.client = await getClient();
      state.client.auth.onAuthStateChange(() => {
        setTimeout(refresh, 0);
      });
      return await refresh();
    } catch (e) {
      return null;
    }
  })();

  window.BZAuth = {
    ready,
    get state() { return state; },
    isLoggedIn: () => !!state.session,
    isMember: () => !!(state.profile && state.profile.invited),
    onChange(fn) { listeners.push(fn); if (state.client) fn(state); },

    async login(email, password) {
      await ready;
      const { error } = await state.client.auth.signInWithPassword({ email, password });
      if (error) throw new Error(friendly(error.message));
      await refresh();
      return state;
    },

    async signup(email, password, nickname) {
      await ready;
      const { error } = await state.client.auth.signUp({
        email,
        password,
        options: { data: { nickname } },
      });
      if (error) throw new Error(friendly(error.message));
      // 若项目关了邮箱确认，注册完直接就是登录态
      const { data } = await state.client.auth.getSession();
      if (!data.session) {
        const { error: e2 } = await state.client.auth.signInWithPassword({ email, password });
        if (e2) throw new Error('注册成功，但还需要邮箱验证。');
      }
      await refresh();
      return state;
    },

    async redeem(code) {
      await ready;
      const { data, error } = await state.client.rpc('redeem_invite', { p_code: code.trim() });
      if (error) throw new Error(friendly(error.message));
      if (!data) throw new Error('邀请码不对，或者已经用完了。');
      await refresh();
      // 码已经记上了但如果身份没变，说明资料行没建起来——不能报成功
      if (!state.profile || !state.profile.invited) {
        throw new Error('邀请码已记录，但账号资料没建起来，联系管理员处理。');
      }
      return true;
    },

    async logout() {
      await ready;
      await state.client.auth.signOut();
      await refresh();
    },
  };

  const friendly = (m) => {
    const s = String(m || '');
    if (/Invalid login credentials/i.test(s)) return '邮箱或密码不对。';
    if (/already registered/i.test(s)) return '这个邮箱已经注册过了，直接登录吧。';
    if (/Email not confirmed/i.test(s)) return '邮箱还没验证，先去邮箱点确认链接。';
    if (/rate limit/i.test(s)) return '邮件发送太频繁，稍等一会儿再试。';
    if (/Password should be at least/i.test(s)) return '密码太短，至少要 6 位。';
    return s;
  };
})();
