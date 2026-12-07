const H = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  referer: 'https://music.163.com/',
};

const brief = (r) => ({
  status: r.status,
  type: r.type,
  ct: r.headers.get('content-type'),
  cl: r.headers.get('content-length'),
  cr: r.headers.get('content-range'),
  loc: (r.headers.get('location') || '').slice(0, 120),
  url: (r.url || '').slice(0, 120),
});

export async function onRequestGet({ request }) {
  const id = (new URL(request.url).searchParams.get('id') || '444323757').replace(/\D/g, '');
  const outer = 'https://music.163.com/song/media/outer/url?id=' + id + '.mp3';
  const out = { id, outer };

  try {
    const r = await fetch(outer, { headers: H, redirect: 'manual' });
    out.manual = brief(r);
  } catch (e) {
    out.manual = { error: String(e) };
  }

  try {
    const r = await fetch(outer, { headers: H, redirect: 'follow' });
    out.follow = brief(r);
  } catch (e) {
    out.follow = { error: String(e) };
  }

  try {
    const r = await fetch('https://music.163.com/api/song/enhance/player/url?ids=[' + id + ']&br=320000', { headers: H });
    const j = await r.json();
    const item = j && j.data && j.data[0];
    out.enhance = {
      status: r.status,
      code: j && j.code,
      item: item ? { code: item.code, br: item.br, size: item.size, type: item.type, url: (item.url || '').slice(0, 120) } : null,
    };
    if (item && item.url) {
      const u = item.url.replace(/^http:/, 'https:');
      try {
        const ar = await fetch(u, { headers: { ...H, accept: '*/*', range: 'bytes=0-1023' } });
        out.cdn = brief(ar);
      } catch (e) {
        out.cdn = { error: String(e) };
      }
    }
  } catch (e) {
    out.enhance = { error: String(e) };
  }

  return new Response(JSON.stringify(out), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
