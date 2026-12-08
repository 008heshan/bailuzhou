import {
  json,
  fetchNeteaseAccount,
  publicUser,
  seal,
  sessionCookie,
} from '../../_lib/session.js';
import { allowRequest, rateLimited } from '../../_lib/ratelimit.js';

/* 网易云扫码接口会触发 8821 行为验证，官方库也建议改用 Cookie 接入。
   这里只接收登录 Cookie，校验通过后写入加密的 HttpOnly 会话，前端拿不到。 */
const COOKIE_ALLOW = new Set([
  'MUSIC_U', 'MUSIC_A', 'MUSIC_R_U', 'MUSIC_A_T', 'MUSIC_R_T', '__csrf', 'NMTID', '__remember_me',
  '_ntes_nuid', 'WEVNSM', 'WNMCID', 'os', 'appver', 'channel',
]);

const normalizeCookie = (raw) => {
  const text = String(raw || '').trim()
    .replace(/^cookie:\s*/i, '')
    .replace(/[\r\n]+/g, ' ')
    .slice(0, 4096);
  if (!text) return '';

  let pairs;
  if (/;/.test(text) || /(^|;\s*)MUSIC_U\s*=/i.test(text)) {
    pairs = text.split(';').map((part) => {
      const i = part.indexOf('=');
      if (i <= 0) return null;
      return [part.slice(0, i).trim(), part.slice(i + 1).trim()];
    }).filter(Boolean);
  } else {
    // 用户只复制了 MUSIC_U 的值
    pairs = [['MUSIC_U', text]];
  }

  const map = new Map();
  pairs.forEach(([name, value]) => {
    if (!name || !value || !COOKIE_ALLOW.has(name) || map.has(name)) return;
    map.set(name, name + '=' + value);
  });
  return Array.from(map.values()).join('; ');
};

export async function onRequestPost({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'login:netease', limit: 10, windowMs: 60000 }))) {
    return rateLimited(30);
  }
  let body = null;
  try {
    body = await request.json();
  } catch (e) {
    body = null;
  }

  const cookie = normalizeCookie(body && body.cookie);
  if (!cookie || !/(^|;\s*)MUSIC_U=/.test(cookie)) {
    return json({ error: 'bad_cookie' }, 400);
  }

  const account = await fetchNeteaseAccount(cookie, 6000);
  if (!account) {
    return json({ error: 'invalid_cookie' }, 401);
  }

  const user = publicUser(account);
  const token = await seal({
    platform: 'netease',
    cookie,
    user,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  }, env);

  return json({ ok: true, user }, 200, {
    'set-cookie': sessionCookie(token),
  });
}
