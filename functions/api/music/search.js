const HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  referer: 'https://music.163.com/',
};

const json = (data, status = 200, cache = 'no-store') => new Response(JSON.stringify(data), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': cache,
  },
});

const readJson = async (url, init) => {
  try {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    return null;
  }
};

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

  const enc = encodeURIComponent(q);
  let upstreamFailed = false;

  // 旧版接口在多数边缘节点可用
  let data = await readJson(
    'https://music.163.com/api/search/get?s=' + enc + '&type=1&limit=12&offset=0',
    { headers: HEADERS }
  );
  upstreamFailed = !data;
  let raw = Array.isArray(data?.result?.songs) ? data.result.songs.slice(0, 12) : [];

  // 旧版接口被限流时，退到 cloudsearch
  if (!raw.length) {
    data = await readJson(
      'https://music.163.com/api/cloudsearch/pc',
      {
        method: 'POST',
        headers: { ...HEADERS, 'content-type': 'application/x-www-form-urlencoded' },
        body: 's=' + enc + '&type=1&limit=12&offset=0',
      }
    );
    upstreamFailed = !data;
    raw = Array.isArray(data?.result?.songs) ? data.result.songs.slice(0, 12) : [];
  }

  // 空结果不写浏览器缓存，避免一次限流后五分钟都显示“没找到”
  if (!raw.length) {
    return json({ songs: [], upstream: upstreamFailed ? 'error' : 'empty' });
  }

  const covers = {};
  raw.forEach((song) => {
    const pic = song?.al?.picUrl || song?.album?.picUrl || '';
    if (pic) covers[song.id] = pic;
  });

  const missing = raw.filter((song) => !covers[song.id]).map((song) => song.id).filter(Boolean);
  if (missing.length) {
    try {
      const detailRes = await fetch(
        'https://music.163.com/api/song/detail?ids=[' + missing.join(',') + ']',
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

  const songs = raw.map((song) => {
    const artists = song.ar || song.artists || [];
    const album = song.al || song.album || {};
    return {
      id: song.id,
      name: song.name || '',
      artist: artists.map((a) => a.name).filter(Boolean).join(' / '),
      album: album.name || '',
      duration: song.dt || song.duration || 0,
      fee: song.fee || 0,
      cover: covers[song.id] || '',
    };
  });

  const response = json({ songs, upstream: 'ok' }, 200, 'public, max-age=300');
  if (songs.length && cache && typeof waitUntil === 'function') {
    waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}
