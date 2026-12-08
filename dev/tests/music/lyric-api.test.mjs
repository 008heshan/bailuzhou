import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestGet } from '../../../functions/api/music/lyric.js';

const jsonResponse = (body) => new Response(JSON.stringify(body), {
  status: 200,
  headers: { 'content-type': 'application/json' },
});

const withFetch = async (mock, fn) => {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
};

test('lyric API：网易云返回逐字、LRC 与翻译', async () => {
  await withFetch(async () => jsonResponse({
    lrc: { lyric: '[00:01.00]你好' },
    tlyric: { lyric: '[00:01.00]Hello' },
    yrc: { lyric: '[1000,2000](1000,500,0)你(1500,500,0)好' },
  }), async () => {
    const request = new Request('http://local/api/music/lyric?source=netease&id=123456');
    const res = await onRequestGet({ request, waitUntil: () => {} });
    const data = await res.json();
    assert.equal(data.lrc, '[00:01.00]你好');
    assert.equal(data.tlyric, '[00:01.00]Hello');
    assert.equal(data.words.length, 1);
    assert.deepEqual(data.words[0].words.map((w) => w.text), ['你', '好']);
  });
});

test('lyric API：没有 YRC 时 words 为空并保留 LRC', async () => {
  await withFetch(async () => jsonResponse({
    lrc: { lyric: '[00:01.00]你好' },
    yrc: { lyric: '' },
  }), async () => {
    const request = new Request('http://local/api/music/lyric?source=netease&id=123456');
    const res = await onRequestGet({ request, waitUntil: () => {} });
    const data = await res.json();
    assert.deepEqual(data.words, []);
    assert.equal(data.lrc, '[00:01.00]你好');
  });
});

test('lyric API：非法 QQ id 直接返回空', async () => {
  const request = new Request('http://local/api/music/lyric?source=qq&id=bad!');
  const res = await onRequestGet({ request, waitUntil: () => {} });
  const data = await res.json();
  assert.equal(data.lrc, '');
  assert.equal(data.tlyric, '');
});
