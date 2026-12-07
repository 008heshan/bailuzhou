/* ============================================================
   音乐站 · 专辑详情
   把专辑展开成站点统一的曲目结构，交给前端队列播放。
   ============================================================ */
import { json, readSession, mergeCookieHeaders, SESSION_COOKIES } from './_lib/session.js';
import { weapiFetch } from './_lib/weapi.js';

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
    title: String(item.name || ''),
    artist: artists.join(' / '),
    album: String(album.name || ''),
    duration: Number(item.dt || item.duration) || 0,
    fee: Number(item.fee) || 0,
    cover: https(album.picUrl),
  };
}).filter((item) => /^\d{3,20}$/.test(item.id));

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const source = (params.get('source') || 'netease').toLowerCase();
  const id = String(params.get('id') || '').trim();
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
