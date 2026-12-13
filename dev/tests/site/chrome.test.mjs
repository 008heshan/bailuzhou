import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve('C:/Users/Administrator/Desktop/bailuzhou');
const SKIP = new Set(['.git', '.preview', '.workbuddy', '.wrangler', 'node_modules', 'dev', 'functions']);

const navTpl = fs.readFileSync(path.join(ROOT, 'dev/partials/nav.html'), 'utf8');
const footTpl = fs.readFileSync(path.join(ROOT, 'dev/partials/footer.html'), 'utf8');
const norm = (s) => s.replace(/\s+/g, ' ').trim();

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
  name.toLowerCase() === current ? ' class="is-current" aria-current="page"' : '');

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

test('导航与页脚：所有主站页面都和模板一致', () => {
  const bad = [];
  let checked = 0;
  for (const file of pages) {
    const html = fs.readFileSync(file, 'utf8');
    if (!html.includes('<header class="nav"')) continue;
    checked += 1;
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    const nav = (html.match(/<header class="nav"[\s\S]*?<\/header>/) || [''])[0];
    const foot = (html.match(/<footer class="footer">[\s\S]*?<\/footer>/) || [''])[0];
    const wantNav = fill(navTpl, sectionOf(rel));
    if (norm(nav) !== norm(wantNav)) bad.push(rel + ' 导航和模板不一致');
    if (norm(foot) !== norm(footTpl)) bad.push(rel + ' 页脚和模板不一致');
    if (!foot.includes('/privacy/')) bad.push(rel + ' 页脚缺少隐私入口');
  }
  assert.ok(checked >= 20, '应覆盖至少 20 个主站页面，实际 ' + checked);
  assert.deepEqual(bad, []);
});
