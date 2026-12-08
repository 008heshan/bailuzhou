import { qqSearch } from './_lib/qq.js';
import { kugouSearch } from './_lib/kugou.js';

const HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  referer: 'https://music.163.com/',
};

const LIMIT = 30;
const CACHE_VERSION = 'v4';
const https = (value) => String(value || '').replace(/^http:/, 'https:');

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
  const source = (url.searchParams.get('source') || 'netease').toLowerCase();
  if (!q) return json({ songs: [] });

  if (source === 'qq') {
    try {
      const songs = await qqSearch(q);
      return json({ songs, upstream: 'ok', source: 'qq' }, 200, 'public, max-age=300');
    } catch (e) {
      return json({ songs: [], upstream: 'error', source: 'qq' });
    }
  }

  if (source === 'kugou') {
    try {
      const songs = await kugouSearch(q);
      return json({ songs, upstream: 'ok', source: 'kugou' }, 200, 'public, max-age=300');
    } catch (e) {
      return json({ songs: [], upstream: 'error', source: 'kugou' });
    }
  }

  let cache = null;
  try { cache = caches.default; } catch (e) { /* ignore */ }
  const cacheKey = new Request(request.url + (request.url.includes('?') ? '&' : '?') + '__v=' + CACHE_VERSION, { method: 'GET' });
  if (cache) {
    const hit = await cache.match(cacheKey);
    if (hit) return hit;
  }

  const enc = encodeURIComponent(q);
  let upstreamFailed = false;

  // cloudsearch 结果更全，带完整专辑和 fee，优先用它
  let data = await readJson(
    'https://music.163.com/api/cloudsearch/pc',
    {
      method: 'POST',
      headers: { ...HEADERS, 'content-type': 'application/x-www-form-urlencoded' },
      body: 's=' + enc + '&type=1&limit=' + LIMIT + '&offset=0',
    }
  );
  upstreamFailed = !data;
  let raw = Array.isArray(data?.result?.songs) ? data.result.songs.slice(0, LIMIT) : [];

  // 新版接口被限流时，退回旧版搜索
  if (!raw.length) {
    data = await readJson(
      'https://music.163.com/api/search/get?s=' + enc + '&type=1&limit=' + LIMIT + '&offset=0',
      { headers: HEADERS }
    );
    upstreamFailed = !data;
    raw = Array.isArray(data?.result?.songs) ? data.result.songs.slice(0, LIMIT) : [];
  }

  // 空结果不写浏览器缓存，避免一次限流后五分钟都显示“没找到”
  if (!raw.length) {
    return json({ songs: [], upstream: upstreamFailed ? 'error' : 'empty' });
  }

  const covers = {};
  const details = {};
  raw.forEach((song) => {
    const pic = song?.al?.picUrl || song?.album?.picUrl || '';
    if (pic) covers[song.id] = pic;
    details[song.id] = song;
  });

  const missing = raw.filter((song) => !covers[song.id] || !Number(song.dt || song.duration)).map((song) => song.id).filter(Boolean);
  if (missing.length) {
    try {
      const detailRes = await fetch(
        'https://music.163.com/api/song/detail?ids=[' + missing.join(',') + ']',
        { headers: HEADERS, signal: AbortSignal.timeout(3500) }
      );
      if (detailRes.ok) {
        const detail = await detailRes.json();
        (detail.songs || []).forEach((song) => {
          if (!covers[song.id]) covers[song.id] = song?.album?.picUrl || '';
          // 详情接口的 dt 是官方时长，独立于播放权限，能补上搜索接口缺的时长
          if (!Number(details[song.id]?.dt || details[song.id]?.duration) && Number(song.dt || song.duration)) {
            details[song.id] = { ...details[song.id], dt: Number(song.dt || song.duration) };
          }
        });
      }
    } catch (e) {
      /* 封面 / 时长补全失败不影响搜索结果 */
    }
  }

  const songs = raw.map((song) => {
    const artists = song.ar || song.artists || [];
    const album = song.al || song.album || {};
    const detail = details[song.id] || {};
    return {
      id: song.id,
      name: song.name || '',
      artist: artists.map((a) => a.name).filter(Boolean).join(' / '),
      artists: artists.map((a) => ({ name: String(a.name || ''), id: String(a.id || '') }))
        .filter((a) => a.name),
      artistId: String((artists[0] && artists[0].id) || ''),
      album: album.name || '',
      albumId: String(album.id || ''),
      duration: Number(song.dt || song.duration || detail.dt || detail.duration) || 0,
      // 1 = VIP，4 = 付费专辑，8 = 免费低码率，不能把 8 当 VIP
      fee: Number(song.fee) || 0,
      cover: https(covers[song.id] || ''),
      source: 'netease',
      mediaId: '',
    };
  });

  const response = json({ songs, upstream: 'ok' }, 200, 'public, max-age=300');
  if (songs.length && cache && typeof waitUntil === 'function') {
    waitUntil(cache.put(cacheKey, response.clone()));
  }
  return response;
}
