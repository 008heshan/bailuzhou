const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const H = { 'user-agent': UA, accept: 'application/json, text/plain, */*' };

const hostOf = (u) => {
  try { return new URL(u).host; } catch (e) { return ''; }
};
const schemeOf = (u) => {
  try { return new URL(u).protocol; } catch (e) { return ''; }
};

const testResolver = async (name, url) => {
  const out = { name };
  try {
    const r = await fetch(url, { headers: H, redirect: 'manual', signal: AbortSignal.timeout(12000) });
    out.status = r.status;
    out.ct = r.headers.get('content-type');
    let cdn = r.headers.get('location') || '';
    if (!cdn && r.ok) {
      const j = await r.json().catch(() => null);
      cdn = (j && (j.url || (j.data && j.data.url))) || '';
    }
    cdn = cdn.replace(/^http:/, 'https:');
    out.cdnHost = hostOf(cdn);
    out.cdnScheme = schemeOf(cdn);
    out.hasCdn = !!cdn;
    if (cdn) {
      try {
        const c = await fetch(cdn, {
          headers: { ...H, range: 'bytes=0-1023', origin: 'https://bailuzhou.top' },
          signal: AbortSignal.timeout(12000),
        });
        out.cdn = {
          status: c.status,
          ct: c.headers.get('content-type'),
          acao: c.headers.get('access-control-allow-origin'),
          cr: c.headers.get('content-range'),
        };
      } catch (e) {
        out.cdn = { error: String(e).slice(0, 120) };
      }
    }
  } catch (e) {
    out.error = String(e).slice(0, 140);
  }
  return out;
};

export async function onRequestGet({ request }) {
  const id = (new URL(request.url).searchParams.get('id') || '444323757').replace(/\D/g, '');
  const vip = (new URL(request.url).searchParams.get('vip') || '27961159').replace(/\D/g, '');
  const out = { id, vip };

  out.resolvers = [];
  out.resolvers.push(await testResolver('injahow', 'https://api.injahow.cn/meting/?type=url&id=' + id));
  out.resolvers.push(await testResolver('qijieya', 'https://api.qijieya.cn/meting/?type=url&id=' + id));
  out.resolvers.push(await testResolver('gdstudio', 'https://music-api.gdstudio.xyz/api.php?types=url&source=netease&id=' + id));

  out.vipResult = await testResolver('injahow-vip', 'https://api.injahow.cn/meting/?type=url&id=' + vip);

  return new Response(JSON.stringify(out), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}
