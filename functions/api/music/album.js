/* ============================================================
   音乐站 · 专辑详情
   把专辑展开成站点统一的曲目结构，交给前端队列播放。
   网易云 / QQ 音乐公开可取；酷狗收藏专辑用登录态的云歌单。
   ============================================================ */
import { json, readSession, mergeCookieHeaders, SESSION_COOKIES } from './_lib/session.js';
import { weapiFetch } from './_lib/weapi.js';
import { qqAlbumTracks } from './_lib/qq.js';
import { kugouCloudTracks, kugouTrack, kugouImage } from './_lib/kugou.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const https = (value) => String(value || '').replace(/^http:/, 'https:');

const neteaseSongs = (list) => (list || []).map((item) => {
  const rawArtists = Array.isArray(item.ar) ? item.ar : (Array.isArray(item.artists) ? item.artists : []);
  const artists = rawArtists.map((a) => a && a.name).filter(Boolean);
  const album = item.al || item.album || {};
  return {
    source: 'netease',
    id: String(item.id || ''),
    mediaId: '',
    albumId: String(album.id || ''),
    artistId: String((rawArtists[0] && rawArtists[0].id) || ''),
    title: String(item.name || ''),
    artist: artists.join(' / '),
    artists: rawArtists.map((a) => ({ name: String((a && a.name) || ''), id: String((a && a.id) || '') }))
      .filter((a) => a.name),
    album: String(album.name || ''),
    duration: Number(item.dt || item.duration) || 0,
    fee: Number(item.fee) || 0,
    cover: https(album.picUrl),
  };
}).filter((item) => /^\d{3,20}$/.test(item.id));

const qqCover = (mid) => (/^[A-Za-z0-9]{1,64}$/.test(mid || '')
  ? 'https://y.gtimg.cn/music/photo_new/T002R300x300M000' + mid + '.jpg'
  : '');

const handleQq = async (request, env, id) => {
  const mid = id.startsWith('album:') ? id.slice(6) : id;
  if (!/^[A-Za-z0-9]{1,64}$/.test(mid)) return json({ error: 'bad_id' }, 400);
  const session = await readSession(request, env, SESSION_COOKIES.qq);
  try {
    const songs = await qqAlbumTracks(mid, session || null);
    const first = songs[0] || {};
    return json({
      source: 'qq',
      id,
      title: first.album || '',
      cover: qqCover(mid),
      artist: first.artist || '',
      songs,
    }, 200, { 'cache-control': 'public, max-age=300' });
  } catch (e) {
    return json({ error: 'unavailable' }, 502);
  }
};

const kugouGet = async (path) => {
  const res = await fetch('https://mobileservice.kugou.com/api/v3/' + path, {
    headers: { referer: 'https://m.kugou.com/', 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const root = await res.json().catch(() => null);
  if (!root || Number(root.status) !== 1 || !root.data) throw new Error('unavailable');
  return root.data;
};

const handleKugou = async (request, env, id) => {
  if (id.startsWith('kualbum:')) {
    const listid = id.slice(8);
    const session = await readSession(request, env, SESSION_COOKIES.kugou);
    if (!session || !session.userid || !session.token) return json({ error: 'login_required' }, 401);
    try {
      const songs = await kugouCloudTracks(session, listid, 200);
      return json({ source: 'kugou', id, title: '', cover: '', songs }, 200, {
        'cache-control': 'no-store',
      });
    } catch (e) {
      if (e && e.message === 'login_required') return json({ error: 'login_required' }, 401);
      return json({ error: 'unavailable' }, 502);
    }
  }

  if (!id.startsWith('album:')) {
    if (/^\d{1,20}$/.test(id)) id = 'album:' + id;
    else return json({ error: 'bad_id' }, 400);
  }
  const albumid = id.slice(6);
  if (!/^\d{1,20}$/.test(albumid)) return json({ error: 'bad_id' }, 400);
  try {
    const info = await kugouGet('album/info?albumid=' + encodeURIComponent(albumid));
    const title = String(info.albumname || '');
    const artist = String(info.singername || '');
    const cover = kugouImage(info.imgurl);
    const songs = [];
    const seen = new Set();
    for (let page = 1; page <= 10; page += 1) {
      const data = await kugouGet('album/song?albumid=' + encodeURIComponent(albumid)
        + '&page=' + page + '&pagesize=100');
      const list = Array.isArray(data.info) ? data.info : [];
      list.forEach((row) => {
        const track = kugouTrack(row, cover, title);
        if (track && !seen.has(track.id)) {
          seen.add(track.id);
          songs.push(track);
        }
      });
      const total = Number(data.total) || 0;
      if (!list.length || list.length < 100 || (total > 0 && songs.length >= total)) break;
    }
    return json({ source: 'kugou', id, title, cover, artist, songs }, 200, {
      'cache-control': 'public, max-age=300',
    });
  } catch (e) {
    return json({ error: 'unavailable' }, 502);
  }
};

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const source = (params.get('source') || 'netease').toLowerCase();
  const id = String(params.get('id') || '').trim();
  if (!id) return json({ error: 'bad_id' }, 400);

  if (source === 'qq') return handleQq(request, env, id);
  if (source === 'kugou') return handleKugou(request, env, id);
  if (source !== 'netease') return json({ error: 'unsupported' }, 400);

  if (!/^\d{1,20}$/.test(id)) return json({ error: 'bad_id' }, 400);

  const session = await readSession(request, env, SESSION_COOKIES.netease);
  const cookie = mergeCookieHeaders('os=pc; appver=2.10.13', session && session.cookie ? session.cookie : '');

  try {
    const { data } = await weapiFetch(
      'https://music.163.com/weapi/v1/album/' + id,
      {},
      { cookie, timeout: 9000 }
    );
    const album = data && data.album;
    const songs = (data && data.songs) || [];
    if (!album || !songs.length) return json({ error: 'unavailable' }, 404);

    const artists = Array.isArray(album.artists)
      ? album.artists.map((a) => a && a.name).filter(Boolean)
      : (album.artist && album.artist.name ? [album.artist.name] : []);

    return json({
      source: 'netease',
      id,
      title: String(album.name || ''),
      cover: https(album.picUrl),
      artist: artists.join(' / '),
      songs: neteaseSongs(songs),
    }, 200, { 'cache-control': 'public, max-age=300' });
  } catch (e) {
    return json({ error: 'unavailable' }, 502);
  }
}
