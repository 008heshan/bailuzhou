import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const ROOT = path.resolve('C:/Users/Administrator/Desktop/bailuzhou');
const SKIP = new Set(['.git', '.preview', '.workbuddy', '.wrangler', 'node_modules', 'dev', 'functions', 'assets']);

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

test('CSP：所有内联脚本都有哈希且未使用 unsafe-inline', () => {
  const middleware = fs.readFileSync(path.join(ROOT, 'functions/_middleware.js'), 'utf8');
  const cspMatch = middleware.match(/"script-src[^"]*"/);
  assert.ok(cspMatch, 'middleware 应包含 script-src');
  const csp = cspMatch[0];
  assert.ok(!csp.includes("'unsafe-inline'"), 'script-src 不应包含 unsafe-inline');
  const allowed = new Set((csp.match(/sha256-[A-Za-z0-9+/=]+/g) || []));

  const missing = [];
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    const re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi;
    let m;
    while ((m = re.exec(html))) {
      if (/\bsrc\s*=/i.test(m[1])) continue;
      // JSON-LD 是数据块，不执行脚本，不需要 CSP 哈希
      if (/type\s*=\s*["']application\/ld\+json["']/i.test(m[1])) continue;
      const body = m[2];
      if (!body.trim()) continue;
      // 浏览器解析 HTML 时会把 CRLF 规范成 LF，哈希要按规范化后的文本算
      const normalized = body.replace(/\r\n/g, '\n');
      const hash = 'sha256-' + crypto.createHash('sha256').update(normalized).digest('base64');
      if (!allowed.has(hash)) missing.push(path.relative(ROOT, file));
    }
  }
  assert.deepEqual(missing, [], '这些页面的内联脚本没有写进 CSP: ' + missing.join(', '));
});
