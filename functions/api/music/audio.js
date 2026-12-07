/* ============================================================
   音乐站 · 音频源解析
   网易云会拦截 Cloudflare 边缘的直连音频请求；
   这里只调用公开解析器拿到 CDN 直链，再由浏览器直接取流。
   音频不经过本站后端，Range 与真实频谱都交给浏览器。
   ============================================================ */

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  },
});

const isCdn = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /(^|\.)music\.126\.net$/i.test(url.hostname);
  } catch (e) {
    return false;
  }
};

const RESOLVERS = [
  (id) => 'https://api.injahow.cn/meting/?type=url&id=' + id,
  (id) => 'https://api.qijieya.cn/meting/?type=url&id=' + id,
];

const TTL = 4 * 60 * 1000;
const sourceCache = new Map();

const resolveSource = async (id) => {
  const hit = sourceCache.get(id);
  if (hit && hit.exp > Date.now()) return hit.url;

  for (const build of RESOLVERS) {
    try {
      const res = await fetch(build(id), {
        headers: { 'user-agent': UA, accept: 'application/json, text/plain, */*' },
        redirect: 'manual',
        signal: AbortSignal.timeout(9000),
      });

      let url = '';
      if (res.status >= 300 && res.status < 400) {
        url = res.headers.get('location') || '';
      } else if (res.ok) {
        const data = await res.json().catch(() => null);
        url = (data && (data.url || (data.data && data.data.url))) || '';
      }

      url = String(url).replace(/^http:/, 'https:');
      if (isCdn(url)) {
        sourceCache.set(id, { url, exp: Date.now() + TTL });
        return url;
      }
    } catch (e) {
      /* 换下一个解析器 */
    }
  }
  return null;
};

export async function onRequestGet({ request }) {
  const id = (new URL(request.url).searchParams.get('id') || '').trim();
  if (!/^\d{3,20}$/.test(id)) return json({ error: 'bad_id' }, 400);

  const url = await resolveSource(id);
  if (!url) return json({ error: 'unavailable' }, 404);

  return new Response(null, {
    status: 302,
    headers: {
      location: url,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
    },
  });
}
