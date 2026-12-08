import { allowRequest, rateLimited } from './music/_lib/ratelimit.js';

/* 主站前端错误信标：最小化字段，写到 Cloudflare 日志里。 */
export async function onRequestPost({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'site-log', limit: 30, windowMs: 60000 }))) {
    return rateLimited(30);
  }
  let body = null;
  try {
    body = await request.json();
  } catch (e) {
    body = null;
  }
  const message = String((body && body.message) || '').slice(0, 500);
  if (!message) {
    return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
  }
  const stack = String((body && body.stack) || '').slice(0, 2000);
  const url = String((body && body.url) || '').slice(0, 300);
  const ua = String(request.headers.get('user-agent') || '').slice(0, 200);
  console.error('[site-client-error]', JSON.stringify({ message, stack, url, ua }));
  return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
}
