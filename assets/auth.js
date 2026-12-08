/* ============================================================
   白鹭洲 · 账号
   登录 / 注册 / 兑换邀请码 / 重置密码 / 当前用户

   SDK 按需加载：以前一进页面就拉那 100KB，匿名读者白下。
   现在只有「本地有登录痕迹」或者「真的要写数据」时才去拿。
   ============================================================ */
(() => {
  'use strict';

  const cfg = window.BAILUZHOU_BACKEND || {};
  if (!cfg.url || !cfg.anonKey) {
    window.BZAuth = {
      ready: Promise.resolve(null),
      configured: false,
      unavailable: true,
      state: { client: null, session: null, profile: null },
      isLoggedIn: () => false,
      isMember: () => false,
      onChange() {},
    };
    return;
  }

  // SDK 放本地：公共 CDN 在部分网络下会超时，登录会直接卡住
  const SDK = '/assets/supabase-js.min.js?v=2.120.0';

  let clientPromise = null;
  let authBound = false;
  let hydrated = false;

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
      s.src = SDK;
      s.onload = make;
      s.onerror = () => reject(new Error('sdk-load-failed'));
      document.head.appendChild(s);
    });
    return clientPromise;
  };

  /* 本地有没有登录痕迹。supabase 把会话存在 sb-<ref>-auth-token 里，
     没有这个键就说明是匿名读者，那就先别下载 SDK。 */
  const hasSessionHint = () => {
    try {
      for (let i = 0; i < localStorage.length; i += 1) {
        if (/^sb-.*-auth-token$/.test(localStorage.key(i) || '')) return true;
      }
    } catch (e) { /* 隐私模式取不到 localStorage */ }
    return false;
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
    // 用 * 而不是列清单：新版资料字段还没跑 SQL 时，旧账号也不该整份读不出来
    const { data, error } = await state.client
      .from('profiles')
      .select('*')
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

  /* 真正要干事的时候才把 SDK 拉起来 */
  async function ensureClient() {
    if (!state.client) {
      state.client = await getClient();
      if (!authBound) {
        authBound = true;
        state.client.auth.onAuthStateChange(() => {
          setTimeout(refresh, 0);
        });
      }
    }
    if (!hydrated) {
      hydrated = true;
      await refresh();
    }
    return state.client;
  }

  const ready = (async () => {
    // 有登录痕迹（老用户）才预热；匿名读者到此为止，不下载 SDK
    if (!hasSessionHint()) return state;
    try {
      await ensureClient();
      return state;
    } catch (e) {
      return null;
    }
  })();

  window.BZAuth = {
    ready,
    configured: true,
    ensure: ensureClient,
    get state() { return state; },
    isLoggedIn: () => !!state.session,
    isMember: () => !!(state.profile && state.profile.invited),
    onChange(fn) { listeners.push(fn); if (state.client) fn(state); },

    async login(email, password) {
      await ensureClient();
      const { error } = await state.client.auth.signInWithPassword({ email, password });
      if (error) throw new Error(friendly(error.message));
      await refresh();
      return state;
    },

    async signup(email, password, nickname) {
      await ensureClient();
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
      await ensureClient();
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
      await ensureClient();
      await state.client.auth.signOut();
      await refresh();
    },

    /* 忘记密码：发一封带重置链接的邮件，链接回到 /account/?reset=1 */
    async resetPassword(email) {
      await ensureClient();
      const redirectTo = location.origin + '/main/account/?reset=1';
      const { error } = await state.client.auth.resetPasswordForEmail(String(email).trim(), { redirectTo });
      if (error) throw new Error(friendly(error.message));
      return true;
    },

    /* 重置链接回来 / 登录后主动改，都走这个 */
    async updatePassword(pwd) {
      await ensureClient();
      const { error } = await state.client.auth.updateUser({ password: String(pwd) });
      if (error) throw new Error(friendly(error.message));
      await refresh();
      return true;
    },

    /* 改昵称 / 头像 / 名片资料。profiles 的 RLS 只允许本人改自己那一行 */
    async updateProfile(patch) {
      await ensureClient();
      if (!state.session) throw new Error('还没登录。');
      const clean = {};
      if (patch.nickname !== undefined) {
        const n = String(patch.nickname).trim();
        if (!n) throw new Error('昵称不能空着。');
        if (n.length > 16) throw new Error('昵称最多 16 个字。');
        clean.nickname = n;
      }
      if (patch.avatar_url !== undefined) {
        clean.avatar_url = String(patch.avatar_url || '').trim() || null;
      }
      if (patch.bio !== undefined) {
        clean.bio = String(patch.bio || '').trim().slice(0, 60) || null;
      }
      if (patch.mc_id !== undefined) {
        clean.mc_id = String(patch.mc_id || '').trim().slice(0, 32) || null;
      }
      if (!Object.keys(clean).length) return state.profile;

      let { error } = await state.client
        .from('profiles').update(clean).eq('id', state.session.user.id);

      // phase9.sql 还没跑：先把旧字段存上，别让昵称头像也跟着存不了
      if (error && /bio|mc_id/i.test(error.message || '') && /column|schema/i.test(error.message || '')) {
        delete clean.bio;
        delete clean.mc_id;
        if (Object.keys(clean).length) {
          ({ error } = await state.client
            .from('profiles').update(clean).eq('id', state.session.user.id));
        } else {
          error = null;
        }
      }
      if (error) throw new Error(friendlyProfile(error.message));
      await loadProfile();
      emit();
      return state.profile;
    },
  };

  /* 数据库那边还没跑 phase3.sql 的话，报错是英文的 column 不存在 */
  const friendlyProfile = (m) => {
    const s = String(m || '');
    if (/avatar_url/i.test(s) && /column|schema/i.test(s)) {
      return '数据库还差一个字段：去 Supabase 跑一遍 supabase/phase3.sql。';
    }
    if (/bio|mc_id/i.test(s) && /column|schema/i.test(s)) {
      return '数据库还差名片字段：去 Supabase 跑一遍 supabase/phase9.sql。';
    }
    if (/row-level security|permission denied/i.test(s)) return '没有权限改这份资料，重新登录再试。';
    return s;
  };

  const friendly = (m) => {
    const s = String(m || '');
    if (/Invalid login credentials/i.test(s)) return '邮箱或密码不对。';
    if (/already registered/i.test(s)) return '这个邮箱已经注册过了，直接登录吧。';
    if (/Email not confirmed/i.test(s)) return '邮箱还没验证，先去邮箱点确认链接。';
    if (/rate limit/i.test(s)) return '邮件发送太频繁，稍等一会儿再试。';
    if (/Password should be at least/i.test(s)) return '密码太短，至少要 6 位。';
    if (/different from the old|same password/i.test(s)) return '新密码不能和旧的一样。';
    if (/Auth session missing|session.*not found/i.test(s)) return '重置链接过期了，重新发一封。';
    return s;
  };
})();
