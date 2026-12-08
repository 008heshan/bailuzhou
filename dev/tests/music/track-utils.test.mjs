import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeTrack,
  trackKey,
  fmt,
  thumb,
  audioSrc,
  isVip,
  vipWord,
} from '../../../music/track-utils.js';

test('normalizeTrack：网易云合法 id', () => {
  const track = normalizeTrack({ source: 'netease', id: 123456, name: '晴天', artists: [{ name: '周杰伦', id: 1 }] });
  assert.equal(track.source, 'netease');
  assert.equal(track.id, '123456');
  assert.equal(track.title, '晴天');
  assert.deepEqual(track.artists, [{ name: '周杰伦', id: '1' }]);
});

test('normalizeTrack：非法 id 返回 null', () => {
  assert.equal(normalizeTrack({ source: 'netease', id: 'abc' }), null);
  assert.equal(normalizeTrack({ source: 'qq', id: 'bad id' }), null);
  assert.equal(normalizeTrack(null), null);
});

test('normalizeTrack：未知音源回退网易云并校验 id', () => {
  assert.equal(normalizeTrack({ source: 'x', id: '123456' }).source, 'netease');
  assert.equal(normalizeTrack({ source: 'x', id: 'abc' }), null);
});

test('trackKey / fmt', () => {
  assert.equal(trackKey({ source: 'qq', id: 'abc' }), 'qq:abc');
  assert.equal(trackKey(null), '');
  assert.equal(fmt(0), '00:00');
  assert.equal(fmt(61000), '01:01');
  assert.equal(fmt(-1), '00:00');
});

test('thumb：HTTP 升级并补网易云参数', () => {
  assert.equal(
    thumb('http://p1.music.126.net/a.jpg'),
    'https://p1.music.126.net/a.jpg?param=200y200'
  );
  assert.equal(thumb('https://x.test/a.jpg'), 'https://x.test/a.jpg');
  assert.equal(thumb(''), '');
});

test('audioSrc：带上音源、id 与可选参数', () => {
  const url = audioSrc({ source: 'qq', id: 'abc', mediaId: 'm1', albumId: '2', duration: 1000 });
  assert.match(url, /source=qq/);
  assert.match(url, /id=abc/);
  assert.match(url, /media=m1/);
  assert.match(url, /album=2/);
  assert.match(url, /duration=1000/);
});

test('isVip / vipWord', () => {
  assert.equal(isVip({ fee: 1 }), true);
  assert.equal(isVip({ fee: 4 }), true);
  assert.equal(isVip({ fee: 8 }), false);
  assert.equal(vipWord({ fee: 4 }), '付费');
  assert.equal(vipWord({ fee: 1 }), 'VIP');
});
