import test from 'node:test';
import assert from 'node:assert/strict';
import { parseYrc, parseKrc, wordLinesToLrc } from '../../../functions/api/music/_lib/wordlyric.js';

test('parseYrc：字起点是绝对毫秒', () => {
  const lines = parseYrc('[1000,2000](1000,500,0)你(1500,500,0)好');
  assert.equal(lines.length, 1);
  assert.equal(lines[0].t, 1000);
  assert.equal(lines[0].d, 2000);
  assert.deepEqual(lines[0].words.map((w) => [w.t, w.text]), [[1000, '你'], [1500, '好']]);
});

test('parseYrc：兼容相对字起点', () => {
  const lines = parseYrc('[5000,2000](0,500,0)你(500,500,0)好');
  assert.deepEqual(lines[0].words.map((w) => w.t), [5000, 5500]);
});

test('parseYrc：遇到换行和空文本时跳过', () => {
  const lines = parseYrc('[0,1000](0,500,0)测\n\n[2000,1000](2000,500,0)试');
  assert.equal(lines.length, 2);
  assert.equal(lines[1].t, 2000);
});

test('parseKrc：字起点相对行起点', () => {
  const lines = parseKrc('[1000,2000]<0,500,0>你<500,500,0>好');
  assert.equal(lines.length, 1);
  assert.deepEqual(lines[0].words.map((w) => [w.t, w.text]), [[1000, '你'], [1500, '好']]);
});

test('wordLinesToLrc：生成可读的 LRC 文本', () => {
  const text = wordLinesToLrc([
    { t: 1000, words: [{ text: '你' }, { text: '好' }] },
  ]);
  assert.equal(text, '[00:01.00]你好');
});
