/* ============================================================
   主站 · 报名表服务端入口
   前端不再直接写 Supabase：这里做长度校验、蜜罐、冷却与 IP 限流，
   再把干净的字段写入 applications。RLS 仍然只允许匿名插入。
   ============================================================ */

const SUPABASE_URL = 'https://uunkxpdefnwvdhtfngvt.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BfqcDYrqOLAQ3zj6GQQxvA_g9bt-KT5';
const WINDOW_MS = 60 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const MAX_BUCKETS = 1000;

const buckets = new Map();

const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  },
});

const clean = (value, max) => String(value == null ? '' : value)
  .replace(/[\u0000-\u001f\u007f]/g, ' ')
  .trim()
  .slice(0, max);

const clientIp = (request) => {
  const direct = request.headers.get('cf-connecting-ip');
  if (direct) return direct;
  const forwarded = request.headers.get('x-forwarded-for') || '';
  return forwarded.split(',')[0].trim() || 'local';
};

const allow = (ip) => {
  const now = Date.now();
  let entry = buckets.get(ip);
  if (!entry || entry.reset <= now) {
    entry = { count: 0, reset: now + WINDOW_MS };
    buckets.set(ip, entry);
    if (buckets.size > MAX_BUCKETS) {
      buckets.forEach((value, key) => {
        if (value.reset <= now) buckets.delete(key);
      });
    }
  }
  entry.count += 1;
  return entry.count <= MAX_PER_WINDOW;
};

export async function onRequestPost({ request, env }) {
  const ip = clientIp(request);
  if (!allow(ip)) return json({ error: 'rate_limited' }, 429, { 'retry-after': '600' });

  let body = null;
  try {
    body = await request.json();
  } catch (e) {
    body = null;
  }
  if (!body) return json({ error: 'bad_request' }, 400);

  // 蜜罐：机器人填了 website，直接假装成功
  if (clean(body.website, 100)) return json({ ok: true });

  const elapsed = Number(body.elapsed) || 0;
  if (elapsed < 2500) return json({ error: 'too_fast' }, 400);

  const name = clean(body.name, 60);
  const contact = clean(body.contact, 120);
  const mcId = clean(body.mc_id, 32);
  const about = clean(body.about, 2000);
  if (!name || !contact) return json({ error: 'missing_fields' }, 400);
  if (mcId && !/^[A-Za-z0-9_]{3,16}$/.test(mcId)) return json({ error: 'bad_mc_id' }, 400);

  const url = ((env && env.SUPABASE_URL) || SUPABASE_URL).replace(/\/$/, '');
  const anonKey = (env && env.SUPABASE_ANON_KEY) || SUPABASE_ANON_KEY;
  // 配了 service role key 就走服务端写入，配合 phase11 取消匿名直插
  const key = (env && env.SUPABASE_SERVICE_ROLE_KEY) || anonKey;

  try {
    const res = await fetch(url + '/rest/v1/applications', {
      method: 'POST',
      headers: {
        apikey: key,
        Authorization: 'Bearer ' + key,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        name,
        mc_id: mcId || null,
        contact,
        about: about || null,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return json({ error: 'upstream' }, 502);
    return json({ ok: true });
  } catch (e) {
    return json({ error: 'upstream' }, 502);
  }
}
