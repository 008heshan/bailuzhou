import { json, neteaseFetch, readSession, NETEASE_HEADERS } from './_lib/session.js';

const isNeteaseApi = (url) => {
  try { return new URL(url).hostname.endsWith('music.163.com'); } catch (e) { return false; }
};

const resolveSource = async (id, cookie) => {
  const outer = 'https://music.163.com/song/media/outer/url?id=' + id + '.mp3';
  try {
    const res = await fetch(outer, {
      headers: { ...NETEASE_HEADERS, ...(cookie ? { cookie } : {}) },
      redirect: 'manual',
      signal: AbortSignal.timeout(10000),
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location') || '';
      if (location && !/\/404|\/error/i.test(location)) {
        return location.replace(/^http:/, 'https:');
      }
    } else if (res.status === 200) {
      return outer;
    }
  } catch (e) {
    /* 继续走 enhance */
  }

  try {
    const res = await neteaseFetch(
      'https://music.163.com/api/song/enhance/player/url?ids=[' + id + ']&br=320000',
      { cookie, timeout: 10000 }
    );
    if (res.ok) {
      const data = await res.json();
      const url = data?.data?.[0]?.url;
      if (url) return url.replace(/^http:/, 'https:');
    }
  } catch (e) {
    /* 没有可用音源 */
  }
  return null;
};

export async function onRequestGet({ request, env }) {
  const id = (new URL(request.url).searchParams.get('id') || '').trim();
  if (!/^\d{3,20}$/.test(id)) {
    return json({ error: 'bad_id' }, 400);
  }

  const session = await readSession(request, env);
  const cookie = session ? session.cookie : '';
  const range = request.headers.get('range') || '';

  const src = await resolveSource(id, cookie);
  if (!src) return json({ error: 'unavailable' }, 404);

  // 只把平台 cookie 交给 music.163.com，别带去 CDN 域名
  const withCookie = cookie && isNeteaseApi(src);

  let upstream;
  try {
    upstream = await fetch(src, {
      headers: {
        ...NETEASE_HEADERS,
        accept: '*/*',
        ...(withCookie ? { cookie } : {}),
        ...(range ? { range } : {}),
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(30000),
    });
  } catch (e) {
    return json({ error: 'upstream' }, 502);
  }

  const type = upstream.headers.get('content-type') || '';
  const isAudio = type.startsWith('audio/') || type.includes('octet-stream');
  if (!upstream.ok || !isAudio) {
    return json({ error: 'unavailable' }, 404);
  }

  const headers = new Headers();
  headers.set('content-type', type.startsWith('audio/') ? type : 'audio/mpeg');
  headers.set('accept-ranges', 'bytes');
  ['content-length', 'content-range', 'last-modified', 'etag'].forEach((name) => {
    const value = upstream.headers.get(name);
    if (value) headers.set(name, value);
  });
  headers.set('cache-control', cookie ? 'private, no-store' : 'public, max-age=3600');
  headers.set('x-content-type-options', 'nosniff');

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}
