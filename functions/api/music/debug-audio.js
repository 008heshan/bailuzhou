const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const H = { 'user-agent': UA, referer: 'https://music.163.com/', accept: 'application/json, text/plain, */*' };

const brief = (r) => ({
  status: r.status,
  ct: r.headers.get('content-type'),
  cl: r.headers.get('content-length'),
  loc: (r.headers.get('location') || '').slice(0, 90),
});

const probeOuter = async (name, outer, extra) => {
  try {
    const r = await fetch(outer, { headers: { ...H, ...extra }, redirect: 'manual', signal: AbortSignal.timeout(10000) });
    return { name, ...brief(r) };
  } catch (e) {
    return { name, error: String(e).slice(0, 120) };
  }
};

const probeEnhance = async (name, url, extra) => {
  try {
    const r = await fetch(url, { headers: { ...H, ...extra }, signal: AbortSignal.timeout(10000) });
    const j = await r.json();
    const item = j && j.data && j.data[0];
    let host = '';
    try { host = item && item.url ? new URL(item.url).host : ''; } catch (e) { /* ignore */ }
    return { name, status: r.status, code: j && j.code, item: item ? { code: item.code, hasUrl: !!item.url, host, size: item.size } : null };
  } catch (e) {
    return { name, error: String(e).slice(0, 120) };
  }
};

export async function onRequestGet({ request }) {
  const id = (new URL(request.url).searchParams.get('id') || '444323757').replace(/\D/g, '');
  const ip = request.headers.get('cf-connecting-ip') || '';
  const outer = 'https://music.163.com/song/media/outer/url?id=' + id + '.mp3';
  const enhance = 'https://music.163.com/api/song/enhance/player/url?ids=[' + id + ']&br=320000';
  const out = { id, hasClientIp: !!ip };

  const sets = [
    ['none', {}],
    ['client-real', ip ? { 'X-Real-IP': ip } : null],
    ['client-xff', ip ? { 'X-Forwarded-For': ip } : null],
    ['client-all', ip ? { 'X-Real-IP': ip, 'X-Forwarded-For': ip, 'Client-IP': ip } : null],
    ['dns-real', { 'X-Real-IP': '114.114.114.114', 'X-Forwarded-For': '114.114.114.114' }],
  ].filter((x) => x[1]);

  out.outer = [];
  out.enhance = [];
  for (const [name, extra] of sets) {
    out.outer.push(await probeOuter(name, outer, extra));
    out.enhance.push(await probeEnhance(name, enhance, extra));
  }

  return new Response(JSON.stringify(out), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
