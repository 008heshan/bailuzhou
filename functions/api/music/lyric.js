import { json, neteaseFetch } from './_lib/session.js';
import { qqLyric } from './_lib/qq.js';
import { kugouLyric } from './_lib/kugou.js';
import { parseYrc } from './_lib/wordlyric.js';

export async function onRequestGet({ request, waitUntil }) {
  const params = new URL(request.url).searchParams;
  const source = (params.get('source') || 'netease').toLowerCase();
  const id = (params.get('id') || '').trim();

  if (source === 'qq') {
    if (!/^[A-Za-z0-9]{1,64}$/.test(id)) return json({ lrc: '', tlyric: '' });
    try {
      const data = await qqLyric(id);
      return json(data, 200, data.lrc ? { 'cache-control': 'public, max-age=3600' } : { 'cache-control': 'no-store' });
    } catch (e) {
      return json({ lrc: '', tlyric: '' });
    }
  }

  if (source === 'kugou') {
    if (!/^[a-f0-9]{32}$/i.test(id)) return json({ lrc: '', tlyric: '' });
    try {
      const data = await kugouLyric(id, Number(params.get('duration')) || 0);
      return json(data, 200, data.lrc ? { 'cache-control': 'public, max-age=3600' } : { 'cache-control': 'no-store' });
    } catch (e) {
      return json({ lrc: '', tlyric: '' });
    }
  }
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
  let words = [];
  try {
    const res = await neteaseFetch(
      'https://music.163.com/api/song/lyric?id=' + encodeURIComponent(id) + '&lv=1&kv=1&tv=-1&yv=1&ytv=1',
      { timeout: 9000 }
    );
    if (res.ok) {
      const data = await res.json();
      lrc = String(data?.lrc?.lyric || '').slice(0, 60000);
      tlyric = String(data?.tlyric?.lyric || data?.ytlyric?.lyric || '').slice(0, 60000);
      words = parseYrc(data?.yrc?.lyric || '');
    }
  } catch (e) {
    /* 返回空歌词，不阻塞播放 */
  }

  const response = json(
    { lrc, tlyric, words },
    200,
    lrc ? { 'cache-control': 'public, max-age=3600' } : { 'cache-control': 'no-store' }
  );

  if (lrc && cache && typeof waitUntil === 'function') {
    waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}
