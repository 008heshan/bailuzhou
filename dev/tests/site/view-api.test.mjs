import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../../../functions/api/view.js';

const ID = '3f2c1a9e-8b7d-4c6f-9a1b-2d3e4f5a6b7c';

const post = (body, ip) => new Request('http://local/api/view', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
  body: JSON.stringify(body),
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

test('view API：合法 id 返回 204 并调用 RPC', async () => {
  let called = null;
  await withFetch(async (url, options) => {
    called = { url: String(url), body: options.body };
    return new Response(null, { status: 204 });
  }, async () => {
    const res = await onRequestPost({ request: post({ id: ID }, '198.51.100.10'), env: {} });
    assert.equal(res.status, 204);
    assert.match(called.url, /\/rest\/v1\/rpc\/bump_post_view$/);
    assert.deepEqual(JSON.parse(called.body), { p_id: ID });
  });
});

test('view API：非法 id 返回 400 且不请求 Supabase', async () => {
  let called = false;
  await withFetch(async () => {
    called = true;
    return new Response(null, { status: 204 });
  }, async () => {
    const res = await onRequestPost({ request: post({ id: 'not-a-uuid' }, '198.51.100.11'), env: {} });
    assert.equal(res.status, 400);
    assert.equal((await res.json()).error, 'bad_id');
    assert.equal(called, false);
  });
});

test('view API：同一 IP 超过窗口上限返回 429', async () => {
  await withFetch(async () => new Response(null, { status: 204 }), async () => {
    const ip = '198.51.100.12';
    for (let i = 0; i < 60; i += 1) {
      const res = await onRequestPost({ request: post({ id: ID }, ip), env: {} });
      assert.equal(res.status, 204);
    }
    const res = await onRequestPost({ request: post({ id: ID }, ip), env: {} });
    assert.equal(res.status, 429);
  });
});
