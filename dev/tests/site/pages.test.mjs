import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('C:/Users/Administrator/Desktop/bailuzhou');
const SKIP = new Set(['.git', '.preview', '.workbuddy', '.wrangler', 'node_modules', 'dev', 'functions']);

const pages = [];
const walk = (dir) => {
  for (const name of fs.readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = path.join(dir, name);
    const stat = fs.statSync(full);
    if (stat.isDirectory()) walk(full);
    else if (name.endsWith('.html')) pages.push(full);
  }
};
walk(ROOT);

const REDIRECTS = new Set(['/blog', '/blog/', '/creator', '/music']);

const exists = (target) => {
  const clean = target.split('#')[0].split('?')[0];
  if (!clean) return true;
  if (REDIRECTS.has(clean)) return true;
  const abs = path.resolve(ROOT, '.' + (clean.startsWith('/') ? clean : '/' + clean));
  try {
    const stat = fs.statSync(abs);
    if (stat.isDirectory()) return fs.existsSync(path.join(abs, 'index.html'));
    return true;
  } catch (e) {
    return false;
  }
};

test('页面：基础 head 与图片 alt', () => {
  const bad = [];
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    if (!/<html[^>]+lang="zh-CN"/i.test(html)) bad.push(rel + ' 缺少 lang');
    if (!/<meta[^>]+name="viewport"/i.test(html)) bad.push(rel + ' 缺少 viewport');
    if (!/<title>[^<]+<\/title>/i.test(html)) bad.push(rel + ' 缺少 title');
    if (!/<\/body>/i.test(html)) bad.push(rel + ' 缺少 body 结束');
    const imgs = html.match(/<img\b[^>]*>/gi) || [];
    imgs.forEach((img) => {
      if (!/\balt\s*=/.test(img)) bad.push(rel + ' 图片缺少 alt: ' + img.slice(0, 80));
    });
    const buttons = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/gi) || [];
    buttons.forEach((btn) => {
      const text = btn.replace(/<[^>]+>/g, '').replace(/&[^;]+;/g, '').trim();
      const labelled = /\baria-label\s*=/.test(btn) || /\btitle\s*=/.test(btn);
      if (!text && !labelled) bad.push(rel + ' 无文本按钮缺少 aria-label: ' + btn.slice(0, 100));
    });
  }
  assert.deepEqual(bad.slice(0, 30), []);
});

test('页面：本地 href/src 都能找到文件', () => {
  const bad = [];
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    const dir = path.dirname(rel);
    const attrs = html.match(/\b(?:href|src)="([^"]+)"/gi) || [];
    attrs.forEach((item) => {
      const value = item.replace(/^\w+="|"$/g, '');
      if (!value || /^(https?:|\/\/|data:|mailto:|tel:|javascript:|#)/i.test(value)) return;
      const clean = value.split('#')[0].split('?')[0];
      if (!clean) return;
      const local = clean.startsWith('/') ? clean : '/' + path.posix.join(dir.split(path.sep).join('/'), clean);
      if (!exists(local)) bad.push(rel + ' -> ' + value);
    });
  }
  assert.deepEqual(bad.slice(0, 30), []);
});

test('SEO：sitemap 里的页面都存在', () => {
  const xml = fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8');
  const locs = Array.from(xml.matchAll(/<loc>https:\/\/bailuzhou\.top([^<]*)<\/loc>/g)).map((m) => m[1] || '/');
  assert.ok(locs.length >= 10);
  const bad = locs.filter((loc) => !exists(loc));
  assert.deepEqual(bad, []);
  assert.ok(!locs.some((loc) => loc.startsWith('/admin') || loc.startsWith('/creator') || loc.startsWith('/notifications')));
});

test('SEO：RSS feed 结构存在', () => {
  const feed = fs.readFileSync(path.join(ROOT, 'feed.xml'), 'utf8');
  assert.match(feed, /<rss[\s>]/);
  assert.match(feed, /<item>/);
});
