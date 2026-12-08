/**
 * 把 dev/partials/nav.html、dev/partials/footer.html 同步到所有使用主站导航的页面。
 * 用法：node dev/scripts/sync-chrome.mjs
 *
 * 只替换 <header class="nav"> 和 <footer class="footer"> 两块，
 * 页面自己的 head、正文、脚本一概不动。
 * 当前栏目根据页面路径自动加 is-current。
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const SKIP = new Set(['.git', 'node_modules', '.preview', '.wrangler', '.workbuddy', 'dev', 'functions']);

const navTpl = readFileSync(join(root, 'dev/partials/nav.html'), 'utf8').trim();
const footTpl = readFileSync(join(root, 'dev/partials/footer.html'), 'utf8').trim();

const sectionOf = (rel) => {
  const p = rel.startsWith('main/') ? rel.slice(5) : rel;
  if (p.startsWith('about/')) return 'about';
  if (p.startsWith('history/')) return 'history';
  if (p.startsWith('members/')) return 'members';
  if (p.startsWith('works/') || p.startsWith('work/')) return 'works';
  if (p.startsWith('community/') || p.startsWith('blog/')
      || p.startsWith('a/') || p.startsWith('p/')) return 'community';
  return '';
};

const fill = (tpl, current) => tpl.replace(/\{\{CUR_([A-Z]+)\}\}/g, (m, name) =>
  name.toLowerCase() === current ? ' class="is-current"' : '');

const htmls = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full);
    else if (name.endsWith('.html')) htmls.push(full);
  }
};
walk(root);

let changed = 0;
let touched = 0;
for (const file of htmls) {
  const src = readFileSync(file, 'utf8');
  if (!src.includes('<header class="nav"') && !src.includes('<footer class="footer">')) continue;
  const rel = relative(root, file).split(sep).join('/');
  const nav = fill(navTpl, sectionOf(rel));
  let next = src;
  if (next.includes('<header class="nav"')) {
    next = next.replace(/<header class="nav"[\s\S]*?<\/header>/, nav);
  }
  if (next.includes('<footer class="footer">')) {
    next = next.replace(/<footer class="footer">[\s\S]*?<\/footer>/, footTpl);
  }
  touched += 1;
  if (next !== src) {
    writeFileSync(file, next);
    changed += 1;
  }
}

console.log(`同步导航/页脚：检查 ${touched} 页，改动 ${changed} 页`);
