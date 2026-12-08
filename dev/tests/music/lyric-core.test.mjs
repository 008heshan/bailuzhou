import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLrcText, parseLyrics, lyricSungRatio } from '../../../music/lyric-core.js';

test('parseLrcText：解析时间标签与正文', () => {
  const map = parseLrcText('[01:02.50]hello\n[00:01.00][00:02.00]world');
  assert.equal(map.get(62500), 'hello');
  assert.equal(map.get(1000), 'world');
  assert.equal(map.get(2000), 'world');
});

test('parseLyrics：逐字行合并翻译', () => {
  const lines = parseLyrics('', '[00:01.00]Hello', [
    { t: 1000, words: [{ t: 1000, d: 500, text: '你' }, { t: 1500, d: 500, text: '好' }] },
  ]);
  assert.equal(lines.length, 1);
  assert.equal(lines[0].text, '你好');
  assert.equal(lines[0].tr, 'Hello');
});

test('parseLyrics：没有逐字时回退 LRC', () => {
  const lines = parseLyrics('[00:01.00]你好\n[00:02.00]再见', '', null);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].text, '你好');
  assert.equal(lines[1].t, 2000);
});

test('lyricSungRatio：按字计算进度', () => {
  const line = {
    words: [
      { t: 0, d: 1000, text: 'ab' },
      { t: 1000, d: 1000, text: 'cd' },
    ],
  };
  assert.equal(lyricSungRatio(line, 0), 0);
  assert.equal(lyricSungRatio(line, 500), 0.25);
  assert.equal(lyricSungRatio(line, 1500), 0.75);
  assert.equal(lyricSungRatio(line, 3000), 1);
});
