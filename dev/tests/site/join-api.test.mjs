import test from 'node:test';
import assert from 'node:assert/strict';
import { onRequestPost } from '../../../functions/api/join.js';

const post = (body, ip) => new Request('http://local/api/join', {
  method: 'POST',
  headers: { 'content-type': 'application/json', 'cf-connecting-ip': ip },
  body: JSON.stringify(body),
});

const valid = {
  name: '测试',
  contact: 'qq:123',
  mc_id: 'Steve',
  about: '想盖房子',
  website: '',
  elapsed: 5000,
};

const withFetch = async (mock, fn) => {
  const original = globalThis.fetch;
  globalThis.fetch = mock;
  try {
    return await fn();
  } finally {
    globalThis.fetch = original;
  }
};

test('join API：合法报名写入成功', async () => {
  await withFetch(async () => new Response(null, { status: 201 }), async () => {
    const res = await onRequestPost({ request: post(valid, '203.0.113.10'), env: {} });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true });
  });
});

test('join API：缺字段返回 400', async () => {
  const res = await onRequestPost({
    request: post({ ...valid, name: '' }, '203.0.113.11'),
    env: {},
  });
  assert.equal(res.status, 400);
  assert.equal((await res.json()).error, 'missing_fields');
});

test('join API：蜜罐直接假装成功且不写库', async () => {
  let called = false;
  await withFetch(async () => {
    called = true;
    return new Response(null, { status: 201 });
  }, async () => {
    const res = await onRequestPost({
      request: post({ ...valid, website: 'bot' }, '203.0.113.12'),
      env: {},
    });
    assert.equal(res.status, 200);
    assert.equal(called, false);
  });
});

test('join API：同一 IP 超过窗口上限返回 429', async () => {
  await withFetch(async () => new Response(null, { status: 201 }), async () => {
    const ip = '203.0.113.13';
    for (let i = 0; i < 5; i += 1) {
      const res = await onRequestPost({ request: post(valid, ip), env: {} });
      assert.equal(res.status, 200);
    }
    const res = await onRequestPost({ request: post(valid, ip), env: {} });
    assert.equal(res.status, 429);
  });
});
