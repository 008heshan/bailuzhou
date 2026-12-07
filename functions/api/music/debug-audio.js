const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const H = { 'user-agent': UA, referer: 'https://music.163.com/', accept: 'application/json, text/plain, */*' };
const MUA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';

const brief = (r) => ({
  status: r.status,
  type: r.type,
  ct: r.headers.get('content-type'),
  cl: r.headers.get('content-length'),
  loc: (r.headers.get('location') || '').slice(0, 90),
});

const hostOf = (u) => {
  try { return new URL(u).host; } catch (e) { return ''; }
};

const probeJson = async (name, url, init, cookie) => {
  try {
    const headers = { ...H, ...(cookie ? { cookie } : {}), ...((init && init.headers) || {}) };
    const r = await fetch(url, { ...(init || {}), headers, signal: AbortSignal.timeout(10000) });
    let text = '';
    try { text = await r.text(); } catch (e) { /* ignore */ }
    let j = null;
    try { j = JSON.parse(text); } catch (e) { /* ignore */ }
    const item = j && j.data && j.data[0];
    return {
      name,
      status: r.status,
      ct: r.headers.get('content-type'),
      code: j && j.code,
      item: item ? { code: item.code, br: item.br, size: item.size, urlHost: hostOf(item.url || ''), hasUrl: !!item.url } : null,
      body: text.slice(0, 120),
    };
  } catch (e) {
    return { name, error: String(e).slice(0, 160) };
  }
};

export async function onRequestGet({ request }) {
  const id = (new URL(request.url).searchParams.get('id') || '444323757').replace(/\D/g, '');
  const out = { id };
  let cookie = '';
  let home = null;

  try {
    const r = await fetch('https://music.163.com/', { headers: H, redirect: 'follow', signal: AbortSignal.timeout(10000) });
    const setCookies = typeof r.headers.getSetCookie === 'function' ? r.headers.getSetCookie() : [];
    cookie = setCookies.map((line) => (line.split(';')[0] || '').trim()).filter(Boolean).join('; ');
    home = { status: r.status, ct: r.headers.get('content-type'), cookieNames: setCookies.map((x) => (x.split('=')[0] || '').trim()) };
  } catch (e) {
    home = { error: String(e).slice(0, 120) };
  }
  out.home = home;
  out.cookieLen = cookie.length;

  const outer = 'https://music.163.com/song/media/outer/url?id=' + id + '.mp3';

  try {
    const r = await fetch(outer, { headers: H, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    out.outerManual = brief(r);
  } catch (e) { out.outerManual = { error: String(e).slice(0, 120) }; }

  try {
    const r = await fetch(outer, { headers: { ...H, ...(cookie ? { cookie } : {}) }, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    out.outerCookie = brief(r);
  } catch (e) { out.outerCookie = { error: String(e).slice(0, 120) }; }

  try {
    const r = await fetch(outer, { headers: { ...H, 'user-agent': MUA, ...(cookie ? { cookie } : {}) }, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    out.outerMobile = brief(r);
  } catch (e) { out.outerMobile = { error: String(e).slice(0, 120) }; }

  const qs = '?ids=[' + id + ']&br=320000';
  out.legacy = await probeJson('legacy', 'https://music.163.com/api/song/enhance/player/url' + qs, null, '');
  out.legacyCookie = await probeJson('legacyCookie', 'https://music.163.com/api/song/enhance/player/url' + qs, null, cookie);
  out.v1 = await probeJson('v1', 'https://music.163.com/api/song/enhance/player/url/v1?ids=[' + id + ']&level=standard&encodeType=mp3', null, '');
  out.v1Cookie = await probeJson('v1Cookie', 'https://music.163.com/api/song/enhance/player/url/v1?ids=[' + id + ']&level=standard&encodeType=mp3', null, cookie);
  out.iface3 = await probeJson('iface3', 'https://interface3.music.163.com/api/song/enhance/player/url' + qs, null, cookie);
  out.oldSongUrl = await probeJson('oldSongUrl', 'https://music.163.com/api/song/url?id=' + id + '&ids=[' + id + ']&br=320000', null, cookie);
  out.download = await probeJson('download', 'https://music.163.com/api/song/enhance/download/url?br=320000&id=' + id, null, cookie);

  return new Response(JSON.stringify(out), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
