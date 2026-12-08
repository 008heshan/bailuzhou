import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequest } from '../../../functions/_middleware.js';

const html = () => new Response('<!DOCTYPE html><html><body>ok</body></html>', {
  status: 200,
  headers: { 'content-type': 'text/html; charset=utf-8' },
});

const go = async (path) => {
  const request = new Request('https://bailuzhou.top' + path, {
    headers: { accept: 'text/html' },
  });
  return onRequest({
    request,
    env: {},
    next: async () => html(),
  });
};

const locationOf = (res) => res.headers.get('location') || '';

test('旧主站地址：首页 301 到 /main/', async () => {
  const res = await go('/');
  assert.equal(res.status, 301);
  assert.equal(locationOf(res), 'https://bailuzhou.top/main/');
});

test('旧主站地址：栏目 301 到 /main/ 下', async () => {
  const res = await go('/about/');
  assert.equal(res.status, 301);
  assert.equal(locationOf(res), 'https://bailuzhou.top/main/about/');

  const noSlash = await go('/community');
  assert.equal(locationOf(noSlash), 'https://bailuzhou.top/main/community/');

  const htmlFile = await go('/about/index.html');
  assert.equal(locationOf(htmlFile), 'https://bailuzhou.top/main/about/index.html');
});

test('旧主站地址：帖子与作品保留查询参数', async () => {
  const res = await go('/p/?id=abc');
  assert.equal(res.status, 301);
  assert.equal(locationOf(res), 'https://bailuzhou.top/main/p/?id=abc');

  const work = await go('/work/?id=xyz');
  assert.equal(locationOf(work), 'https://bailuzhou.top/main/work/?id=xyz');
});

test('旧博客列表回社区，文章子页进 /main/blog/', async () => {
  const list = await go('/blog');
  assert.equal(locationOf(list), 'https://bailuzhou.top/main/community/');

  const article = await go('/blog/how-we-pick/');
  assert.equal(locationOf(article), 'https://bailuzhou.top/main/blog/how-we-pick/');
});

test('新地址不重定向，且带上安全头', async () => {
  const res = await go('/main/');
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-security-policy') || '', /script-src/);

  const help = await go('/help/');
  assert.equal(help.status, 200);

  const music = await go('/music/');
  assert.equal(music.status, 200);
});
