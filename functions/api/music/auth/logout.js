import { json, clearSessionCookie, SESSION_COOKIES } from '../_lib/session.js';

export async function onRequestPost({ request }) {
  const source = new URL(request.url).searchParams.get('source') || 'netease';
  const name = SESSION_COOKIES[source] || SESSION_COOKIES.netease;
  return json({ ok: true }, 200, {
    'set-cookie': clearSessionCookie(name),
  });
}
