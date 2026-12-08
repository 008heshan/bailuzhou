import test from 'node:test';
import assert from 'node:assert/strict';
import { parseQrc } from '../../../functions/api/music/_lib/qrc.js';

test('parseQrc：解析 QRC XML 的行与字', () => {
  const xml = `<?xml version="1.0"?><QrcInfos><LyricInfo><Lyric_1 LyricContent="[1000,2000](1000,500)你(1500,500)好
[3000,1000](3000,500)再(3500,500)见" /></LyricInfo></QrcInfos>`;
  const lines = parseQrc(xml);
  assert.equal(lines.length, 2);
  assert.equal(lines[0].t, 1000);
  assert.equal(lines[0].d, 2000);
  assert.deepEqual(lines[0].words.map((w) => [w.t, w.text]), [[1000, '你'], [1500, '好']]);
  assert.equal(lines[1].t, 3000);
});

test('parseQrc：兼容相对字起点', () => {
  const xml = '<QrcInfos><LyricInfo><Lyric_1 LyricContent="[5000,2000](0,500)你(500,500)好" /></LyricInfo></QrcInfos>';
  const lines = parseQrc(xml);
  assert.deepEqual(lines[0].words.map((w) => w.t), [5000, 5500]);
});

test('parseQrc：无 LyricContent 时返回空数组', () => {
  assert.deepEqual(parseQrc('<QrcInfos></QrcInfos>'), []);
});
