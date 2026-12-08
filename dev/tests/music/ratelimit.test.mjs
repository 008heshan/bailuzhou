import test from 'node:test';
import assert from 'node:assert/strict';
import { allowRequest } from '../../../functions/api/music/_lib/ratelimit.js';

test('allowRequest：固定窗口内超过上限拒绝', async () => {
  const request = new Request('http://local/', {
    headers: { 'cf-connecting-ip': '203.0.113.9' },
  });
  const bucket = 'test-' + Math.random().toString(36).slice(2);
  assert.equal(await allowRequest(request, {}, { bucket, limit: 2, windowMs: 60000 }), true);
  assert.equal(await allowRequest(request, {}, { bucket, limit: 2, windowMs: 60000 }), true);
  assert.equal(await allowRequest(request, {}, { bucket, limit: 2, windowMs: 60000 }), false);
});
