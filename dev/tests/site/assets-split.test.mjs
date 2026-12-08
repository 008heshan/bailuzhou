import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const ROOT = 'C:/Users/Administrator/Desktop/bailuzhou';
const read = (rel) => fs.readFileSync(ROOT + '/' + rel, 'utf8');

const copyOnly = ['main/index.html', 'main/about/index.html', 'main/account/index.html', 'main/join/index.html', 'main/p/index.html'];
const dataPages = ['main/community/index.html', 'main/events/index.html', 'main/members/index.html', 'main/works/index.html', 'main/history/index.html', 'main/machines/index.html'];

test('资源拆包：纯文案页不再加载 site-data.js', () => {
  for (const rel of copyOnly) {
    const html = read(rel);
    assert.ok(html.includes('site-copy.js'), rel + ' 应加载 site-copy.js');
    assert.ok(!html.includes('site-data.js'), rel + ' 不应再加载 site-data.js');
  }
});

test('资源拆包：数据页先加载文案层再加载数据层', () => {
  for (const rel of dataPages) {
    const html = read(rel);
    const copy = html.indexOf('site-copy.js');
    const data = html.indexOf('site-data.js');
    assert.ok(copy >= 0, rel + ' 缺少 site-copy.js');
    assert.ok(data >= 0, rel + ' 缺少 site-data.js');
    assert.ok(copy < data, rel + ' 的 site-copy.js 必须在 site-data.js 之前');
  }
});

test('资源拆包：求助站首页不再加载完整 help.js', () => {
  const home = read('help/index.html');
  assert.ok(home.includes('help-home.js'), '求助站首页应加载轻量脚本');
  assert.ok(!home.includes('/assets/help.js'), '求助站首页不应加载完整 help.js');
  for (const rel of ['help/hall/index.html', 'help/guide/index.html', 'help/ticket/index.html']) {
    assert.ok(read(rel).includes('/assets/help.js'), rel + ' 仍应加载完整 help.js');
  }
});
