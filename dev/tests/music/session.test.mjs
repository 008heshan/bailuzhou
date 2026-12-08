import test from 'node:test';
import assert from 'node:assert/strict';
import { seal, open } from '../../../functions/api/music/_lib/session.js';

const ENV = { MUSIC_SESSION_SECRET: 'unit-test-secret' };

test('seal/open：会话可以加解密往返', async () => {
  const token = await seal({ cookie: 'MUSIC_U=abc', exp: Date.now() + 60000 }, ENV);
  const data = await open(token, ENV);
  assert.equal(data.cookie, 'MUSIC_U=abc');
});

test('seal/open：缺少密钥时拒绝写入，读取返回空', async () => {
  await assert.rejects(() => seal({ cookie: 'x=y', exp: Date.now() + 60000 }, {}));
  assert.equal(await open('a.b', {}), null);
});
