import { json, readSession } from '../_lib/session.js';

export async function onRequestGet({ request, env }) {
  const session = await readSession(request, env);
  if (!session) return json({ loggedIn: false });

  // 会话本身由登录时的官方二维码确认 + 加密 HttpOnly cookie 保护；
  // /me 不再每次去打网易云账号接口，避免被边缘节点拖慢或误判退出。
  return json({
    loggedIn: true,
    platform: session.platform || 'netease',
    user: session.user || { nickname: '网易云用户', avatar: '', vipType: 0, userId: 0 },
  });
}
