import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

const {
  SEARCH_CACHE_TTL,
  readSearchCache,
  writeSearchCache,
  readLyricCache,
  writeLyricCache,
} = await import('../../../music/cache.js');

test('cache：搜索写入后可读取', () => {
  writeSearchCache('netease', '晴天', [{ id: '1', title: '晴天' }]);
  const hit = readSearchCache('netease', '晴天');
  assert.equal(hit.songs.length, 1);
  assert.equal(hit.songs[0].title, '晴天');
  assert.ok(hit.t > 0);
  assert.ok(SEARCH_CACHE_TTL > 0);
});

test('cache：空搜索不写入', () => {
  writeSearchCache('netease', '空', []);
  assert.equal(readSearchCache('netease', '空'), null);
});

test('cache：歌词写入后可读取', () => {
  writeLyricCache('netease:1', [{ t: 0, text: '你好' }]);
  const lines = readLyricCache('netease:1');
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, '你好');
});
