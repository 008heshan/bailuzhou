const UA = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  referer: 'https://music.163.com/',
};

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

export async function onRequestGet({ request }) {
  const q = new URL(request.url).searchParams.get('q') || 'C418';
  const enc = encodeURIComponent(q);
  const targets = [
    ['get-web', 'https://music.163.com/api/search/get/web?s=' + enc + '&type=1&limit=3', {}],
    ['get', 'https://music.163.com/api/search/get?s=' + enc + '&type=1&limit=3&offset=0', {}],
    ['cloudsearch', 'https://music.163.com/api/cloudsearch/pc', {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 's=' + enc + '&type=1&limit=3&offset=0',
    }],
    ['gdstudio', 'https://music-api.gdstudio.xyz/api.php?types=search&source=netease&name=' + enc + '&count=3&pages=1', {}],
    ['meting', 'https://api.injahow.cn/meting/?server=netease&type=search&id=' + enc, {}],
  ];

  const results = await Promise.all(targets.map(async ([name, url, extra]) => {
    try {
      const res = await fetch(url, {
        ...extra,
        headers: { ...UA, ...(extra.headers || {}) },
        signal: AbortSignal.timeout(8000),
      });
      const text = await res.text();
      return { name, status: res.status, type: res.headers.get('content-type'), body: text.slice(0, 260) };
    } catch (err) {
      return { name, error: String(err && err.message || err).slice(0, 160) };
    }
  }));

  return json({ q, results });
}
