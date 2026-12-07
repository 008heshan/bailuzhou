const HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  referer: 'https://music.163.com/',
};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'public, max-age=300',
  },
});

export async function onRequestGet({ request, waitUntil }) {
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim().slice(0, 48);
  if (!q) return json({ songs: [] });

  let cache = null;
  try { cache = caches.default; } catch (e) { /* ignore */ }
  const cacheKey = new Request(request.url, { method: 'GET' });
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  try {
    const searchRes = await fetch(
      'https://music.163.com/api/search/get?s=' + encodeURIComponent(q) + '&type=1&limit=12&offset=0',
      { headers: HEADERS, signal: AbortSignal.timeout(9000) }
    );
    if (!searchRes.ok) return json({ songs: [], error: 'upstream' }, 502);

    const data = await searchRes.json();
    const raw = Array.isArray(data?.result?.songs) ? data.result.songs.slice(0, 12) : [];
    if (!raw.length) return json({ songs: [] });

    let covers = {};
    const ids = raw.map((song) => song.id).filter(Boolean);
    if (ids.length) {
      try {
        const detailRes = await fetch(
          'https://music.163.com/api/song/detail?ids=[' + ids.join(',') + ']',
          { headers: HEADERS, signal: AbortSignal.timeout(3500) }
        );
        if (detailRes.ok) {
          const detail = await detailRes.json();
          (detail.songs || []).forEach((song) => {
            covers[song.id] = song?.album?.picUrl || '';
          });
        }
      } catch (e) {
        /* 封面失败不影响搜索结果 */
      }
    }

    const songs = raw.map((song) => ({
      id: song.id,
      name: song.name,
      artist: (song.artists || []).map((a) => a.name).filter(Boolean).join(' / '),
      album: song?.album?.name || '',
      duration: song.duration || 0,
      fee: song.fee || 0,
      cover: covers[song.id] || '',
    }));

    const response = json({ songs });
    if (songs.length && cache && typeof waitUntil === 'function') waitUntil(cache.put(cacheKey, response.clone()));
    return response;
  } catch (err) {
    return json({ songs: [], error: 'upstream' }, 502);
  }
}
