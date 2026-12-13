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
  name.toLowerCase() === current ? ' class="is-current" aria-current="page"' : '');

// 主站没有「跳到正文」，键盘用户得一路 Tab 过导航。
// 统一在最前面插一条，目标挂到正文容器上。
const SKIP_LINK = '<a class="skip-link" href="#main">跳到正文</a>';

const withSkipLink = (html) => {
  let next = html;
  if (!next.includes('class="skip-link"')) {
    next = next.replace(/<body([^>]*)>/, (m, attrs) => `<body${attrs}>\n${SKIP_LINK}`);
  }
  if (!/id="main"/.test(next)) {
    if (/<main[\s>]/.test(next)) {
      next = next.replace(/<main(\s|>)/, '<main id="main" tabindex="-1"$1');
    } else {
      // 少数页面没有 <main>，就落到标题区
      next = next.replace(/<div class="page-head/, '<div id="main" tabindex="-1" class="page-head');
    }
  }
  // 小动效库：所有主站页面都带上，组件加 data-motion 就有统一动效
  if (!next.includes('assets/motion.js')) {
    next = next.replace('</body>', '<script src="/assets/motion.js?v=ed71f064" defer></script>\n</body>');
  }
  return next;
};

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
  next = withSkipLink(next);
  touched += 1;
  if (next !== src) {
    writeFileSync(file, next);
    changed += 1;
  }
}

console.log(`同步导航/页脚：检查 ${touched} 页，改动 ${changed} 页`);
