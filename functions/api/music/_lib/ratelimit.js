/* ============================================================
   音乐站 · 轻量限流
   优先使用 Cloudflare 的限流绑定（MUSIC_RATE_LIMITER），
   未绑定时退回 isolate 内存窗口限流，避免单实例被刷爆。
   ============================================================ */

const buckets = new Map();
const MAX_BUCKETS = 2000;

const clientIp = (request) => {
  const headers = request && request.headers;
  if (!headers) return 'local';
  const direct = headers.get('cf-connecting-ip');
  if (direct) return direct;
  const forwarded = headers.get('x-forwarded-for') || '';
  const first = forwarded.split(',')[0].trim();
  return first || 'local';
};

const purge = (now) => {
  if (buckets.size < MAX_BUCKETS) return;
  buckets.forEach((bucket, key) => {
    if (bucket.reset <= now) buckets.delete(key);
  });
};

export const allowRequest = async (request, env, { bucket, limit, windowMs }) => {
  const binding = env && env.MUSIC_RATE_LIMITER;
  if (binding && typeof binding.limit === 'function') {
    try {
      const outcome = await binding.limit({ key: bucket + ':' + clientIp(request) });
      if (outcome && outcome.success === false) return false;
      return true;
    } catch (e) {
      /* 绑定异常时退回内存限流 */
    }
  }
  const now = Date.now();
  const key = bucket + ':' + clientIp(request);
  let entry = buckets.get(key);
  if (!entry || entry.reset <= now) {
    entry = { count: 0, reset: now + windowMs };
    buckets.set(key, entry);
    purge(now);
  }
  entry.count += 1;
  return entry.count <= limit;
};

export const rateLimited = (retryAfter = 30) => new Response(JSON.stringify({ error: 'rate_limited' }), {
  status: 429,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'retry-after': String(retryAfter),
  },
});
