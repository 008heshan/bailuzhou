/**
 * 生成 sitemap.xml 与 feed.xml。
 * 用法：node scripts/gen-feeds.mjs
 *
 * 内容有更新后跑一次，把动态文章 / 动态 / 工程也带进搜索引擎和 RSS。
 * 静态页面继续保留，不会覆盖成只剩数据库内容。
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const cfgSrc = readFileSync(root + 'assets/backend-config.js', 'utf8');
const url = (/url:\s*["']([^"']+)["']/.exec(cfgSrc) || [])[1];
const key = (/anonKey:\s*["']([^"']+)["']/.exec(cfgSrc) || [])[1];
const site = 'https://bailuzhou.top';

if (!url || !key) {
  console.error('backend-config.js 里没有 Supabase 地址或 anon key');
  process.exit(1);
}

const api = async (table, query) => {
  const target = `${url.replace(/\/$/, '')}/rest/v1/${table}?${query}`;
  // 用 curl 取，避免 Node 在当前 Windows 环境下直连超时
  const out = execFileSync('curl.exe', [
    '-sS', '--max-time', '30', target,
    '-H', `apikey: ${key}`,
    '-H', `Authorization: Bearer ${key}`,
    '-H', 'Accept: application/json',
  ], { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
  const data = JSON.parse(out);
  if (!Array.isArray(data)) throw new Error(`${table}: ${JSON.stringify(data).slice(0, 120)}`);
  return data;
};

const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
}[c]));

const day = (v) => {
  const d = v ? new Date(v) : new Date();
  return Number.isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
};

const [articles, posts, works] = await Promise.all([
  api('articles', 'select=slug,title,excerpt,published_on,updated_at&status=eq.published&order=published_on.desc'),
  api('posts', 'select=id,title,body,created_at,updated_at&status=eq.published&order=created_at.desc&limit=60'),
  api('works', 'select=id,title,description,year,updated_at&status=eq.published&order=sort.asc'),
]);

const staticPages = [
  ['/', '1.0'], ['/about/', '0.8'], ['/history/', '0.8'], ['/members/', '0.8'],
  ['/works/', '0.8'], ['/events/', '0.7'], ['/community/', '0.9'], ['/join/', '0.9'],
  ['/machines/', '0.7'], ['/islander/', '0.6'],
  ['/blog/notice-lantern/', '0.5'], ['/blog/notice-recruit/', '0.5'],
  ['/blog/scheme-first/', '0.5'], ['/blog/riverbank-retro/', '0.5'],
  ['/blog/how-we-pick/', '0.5'],
];

const urls = [
  ...staticPages.map(([path, priority]) => ({ loc: site + path, lastmod: day(), priority })),
  ...articles.map((a) => ({
    loc: site + '/a/?slug=' + encodeURIComponent(a.slug),
    lastmod: day(a.updated_at || a.published_on),
    priority: '0.6',
  })),
  ...posts.map((p) => ({
    loc: site + '/p/?id=' + p.id,
    lastmod: day(p.updated_at || p.created_at),
    priority: '0.5',
  })),
  ...works.map((w) => ({
    loc: site + '/work/?id=' + w.id,
    lastmod: day(w.updated_at),
    priority: '0.5',
  })),
];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map((u) => `  <url><loc>${esc(u.loc)}</loc><lastmod>${u.lastmod}</lastmod><priority>${u.priority}</priority></url>`).join('\n')}
</urlset>
`;
writeFileSync(root + 'sitemap.xml', sitemap);

const strip = (s) => String(s || '')
  .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
  .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
  .replace(/[*_>#`]+/g, ' ')
  .replace(/\s+/g, ' ').trim();

const items = [
  ...articles.map((a) => ({
    title: a.title,
    link: site + '/a/?slug=' + encodeURIComponent(a.slug),
    date: a.published_on || a.updated_at,
    desc: a.excerpt || '',
  })),
  ...posts.map((p) => ({
    title: p.title,
    link: site + '/p/?id=' + p.id,
    date: p.created_at,
    desc: strip(p.body).slice(0, 140),
  })),
].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 40);

const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
<channel>
  <title>白鹭洲</title>
  <link>${site}/</link>
  <description>白鹭洲的文章与社区动态。</description>
  <language>zh-CN</language>
  <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>
${items.map((i) => `  <item>
    <title>${esc(i.title)}</title>
    <link>${esc(i.link)}</link>
    <guid>${esc(i.link)}</guid>
    <pubDate>${new Date(i.date || Date.now()).toUTCString()}</pubDate>
    <description>${esc(i.desc)}</description>
  </item>`).join('\n')}
</channel>
</rss>
`;
writeFileSync(root + 'feed.xml', feed);

console.log(`sitemap ${urls.length} 条，feed ${items.length} 条`);
