import {
  json,
  seal,
  sessionCookie,
  SESSION_COOKIES,
} from '../../_lib/session.js';
import { normalizeKugouCookie, kugouWebSongInfo } from '../../_lib/kugou.js';
import { allowRequest, rateLimited } from '../../_lib/ratelimit.js';

const CHECK = {
  hash: '28a245b62acb69862b4fe96630aaa66d',
  albumId: '596259',
  duration: 254000,
};

export async function onRequestPost({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'login:kugou', limit: 8, windowMs: 60000 }))) {
    return rateLimited(30);
  }
  let body = null;
  try {
    body = await request.json();
  } catch (e) {
    body = null;
  }

  const creds = normalizeKugouCookie(body && body.cookie);
  if (!creds.cookie || !creds.userid || !creds.token) {
    return json({ error: 'bad_cookie' }, 400);
  }

  // 用一首免费曲目确认网页接口能识别这份 Cookie；识别不到就要求重新复制
  let info = await kugouWebSongInfo(CHECK.hash, CHECK.albumId, CHECK.duration, creds);
  if (!info && creds.dfid && creds.dfid !== '-') {
    info = await kugouWebSongInfo(CHECK.hash, CHECK.albumId, CHECK.duration, {
      ...creds,
      device: creds.dfid,
    });
  }
  if (!info) return json({ error: 'invalid_cookie' }, 401);

  const user = {
    nickname: creds.nickname || '酷狗用户',
    avatar: '',
    vipType: 0,
    userId: Number(creds.userid) || 0,
  };
  const token = await seal({
    platform: 'kugou',
    cookie: creds.cookie,
    userid: creds.userid,
    token: creds.token,
    dfid: creds.dfid,
    device: creds.device,
    user,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  }, env);

  return json({ ok: true, user }, 200, {
    'set-cookie': sessionCookie(token, undefined, SESSION_COOKIES.kugou),
  });
}
