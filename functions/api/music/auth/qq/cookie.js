import {
  json,
  seal,
  sessionCookie,
  SESSION_COOKIES,
} from '../../_lib/session.js';
import { normalizeQqCookie, fetchQqProfile, qqUser } from '../../_lib/qq.js';
import { allowRequest, rateLimited } from '../../_lib/ratelimit.js';

export async function onRequestPost({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'login:qq', limit: 10, windowMs: 60000 }))) {
    return rateLimited(30);
  }
  let body = null;
  try {
    body = await request.json();
  } catch (e) {
    body = null;
  }

  const creds = normalizeQqCookie(body && body.cookie);
  if (!creds.cookie || !creds.key || !creds.uin) {
    return json({ error: 'bad_cookie' }, 400);
  }

  const profile = await fetchQqProfile(creds);
  if (!profile) {
    return json({ error: 'invalid_cookie' }, 401);
  }

  const user = qqUser(profile, creds);
  const token = await seal({
    platform: 'qq',
    cookie: creds.cookie,
    key: creds.key,
    uin: creds.uin,
    loginType: creds.loginType,
    user,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  }, env);

  return json({ ok: true, user }, 200, {
    'set-cookie': sessionCookie(token, undefined, SESSION_COOKIES.qq),
  });
}
