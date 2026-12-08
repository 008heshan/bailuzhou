/* ============================================================
   主站 · 浏览量入口
   浏览器不再直接调 Supabase RPC：这里按 IP 限流、校验帖子 id，
   再代调 bump_post_view。这样刷新狂刷最多只加固定次数。
   ============================================================ */

import { allowRequest, rateLimited } from './music/_lib/ratelimit.js';

const SUPABASE_URL = 'https://uunkxpdefnwvdhtfngvt.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BfqcDYrqOLAQ3zj6GQQxvA_g9bt-KT5';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  },
});

export async function onRequestPost({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'site-view', limit: 60, windowMs: 60 * 60 * 1000 }))) {
    return rateLimited(600);
  }

  let body = null;
  try {
    body = await request.json();
  } catch (e) {
    body = null;
  }
  const id = body && String(body.id || '');
  if (!UUID.test(id)) return json({ error: 'bad_id' }, 400);

  const url = ((env && env.SUPABASE_URL) || SUPABASE_URL).replace(/\/$/, '');
  const key = (env && env.SUPABASE_SERVICE_ROLE_KEY)
    || (env && env.SUPABASE_ANON_KEY)
    || SUPABASE_ANON_KEY;

  try {
    const res = await fetch(url + '/rest/v1/rpc/bump_post_view', {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ p_id: id }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return json({ error: 'upstream' }, 502);
    return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
  } catch (e) {
    return json({ error: 'upstream' }, 502);
  }
}
