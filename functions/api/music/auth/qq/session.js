import { json, open, sessionCookie, SESSION_COOKIES } from '../../_lib/session.js';

export async function onRequestPost({ request, env }) {
  let body = null;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: 'bad_request' }, 400);
  }
  const token = body && typeof body.token === 'string' ? body.token : '';
  if (!token || token.length > 20000) return json({ error: 'bad_token' }, 400);

  const session = await open(token, env);
  if (!session || session.platform !== 'qq' || typeof session.cookie !== 'string' || !session.cookie) {
    return json({ error: 'bad_token' }, 400);
  }
  if (!session.exp || session.exp < Date.now()) return json({ error: 'expired' }, 400);

  return json({ user: session.user || null }, 200, {
    'set-cookie': sessionCookie(token, undefined, SESSION_COOKIES.qq),
  });
}
