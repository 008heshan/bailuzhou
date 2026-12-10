/**
 * 把所有 HTML 里的 ?v=xxx 换成当前资源指纹。
 * 用法：node dev/scripts/bump.mjs
 *
 * 以前是手改版本号，改了四次漏了两次。
 * 现在把 assets/、admin/、各页自己的 js 一起算个 sha1，改了就变，没改就不变。
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const SKIP = new Set(['.git', 'node_modules', '.preview', '.workbuddy', '.wrangler', 'dev']);

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, out);
    else if (/\.(css|js|mjs|json|png)$/.test(name)) out.push(full);
  }
  return out;
};

const files = walk(root).sort();
const sum = createHash('sha1');
for (const f of files) sum.update(f.replace(root, '')).update(readFileSync(f));
const token = sum.digest('hex').slice(0, 8);

const htmls = [];
const walkHtml = (dir) => {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkHtml(full);
    else if (extname(name) === '.html') htmls.push(full);
  }
};
walkHtml(root);

let changed = 0;
for (const f of htmls) {
  const src = readFileSync(f, 'utf8');
  const next = src.replace(/([?&]v=)[A-Za-z0-9]+/g, `$1${token}`);
  if (next !== src) {
    writeFileSync(f, next);
    changed += 1;
  }
}

console.log(`指纹 ${token}　改了 ${changed} 个 HTML（共 ${htmls.length} 个）`);
