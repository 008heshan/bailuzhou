import { json, neteaseFetch } from './_lib/session.js';

export async function onRequestGet({ request, waitUntil }) {
  const id = (new URL(request.url).searchParams.get('id') || '').trim();
  if (!/^\d{3,20}$/.test(id)) return json({ lrc: '', tlyric: '' });

  let cache = null;
  try { cache = caches.default; } catch (e) { /* local dev 可能没有 */ }
  const cacheKey = new Request(request.url, { method: 'GET' });
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  let lrc = '';
  let tlyric = '';
  try {
    const res = await neteaseFetch(
      'https://music.163.com/api/song/lyric?id=' + encodeURIComponent(id) + '&lv=1&kv=1&tv=-1',
      { timeout: 9000 }
    );
    if (res.ok) {
      const data = await res.json();
      lrc = String(data?.lrc?.lyric || '').slice(0, 60000);
      tlyric = String(data?.tlyric?.lyric || '').slice(0, 60000);
    }
  } catch (e) {
    /* 返回空歌词，不阻塞播放 */
  }

  const response = json(
    { lrc, tlyric },
    200,
    lrc ? { 'cache-control': 'public, max-age=3600' } : { 'cache-control': 'no-store' }
  );

  if (lrc && cache && typeof waitUntil === 'function') {
    waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}
