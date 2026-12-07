import { json, readSession, SESSION_COOKIES } from '../_lib/session.js';

export async function onRequestGet({ request, env }) {
  const [netease, qq, kugou] = await Promise.all([
    readSession(request, env, SESSION_COOKIES.netease),
    readSession(request, env, SESSION_COOKIES.qq),
    readSession(request, env, SESSION_COOKIES.kugou),
  ]);

  const accounts = {
    netease: netease ? netease.user || null : null,
    qq: qq ? qq.user || null : null,
    kugou: kugou ? kugou.user || null : null,
  };

  // loggedIn/user 保留给旧前端；新前端看 accounts
  return json({
    loggedIn: !!accounts.netease,
    platform: 'netease',
    user: accounts.netease,
    accounts,
  });
}
