/* ============================================================
   音乐站 · 我的音乐库
   按音源同步账号歌单（含「我喜欢的音乐」）与收藏专辑：
   网易云走 weapi，QQ 音乐 / 酷狗走各自登录态里的官方接口。
   ============================================================ */
import { json, readSession, mergeCookieHeaders, SESSION_COOKIES } from './_lib/session.js';
import { weapiFetch } from './_lib/weapi.js';
import { qqLibrary } from './_lib/qq.js';
import { kugouLibrary } from './_lib/kugou.js';

const https = (value) => String(value || '').replace(/^http:/, 'https:');

const neteasePlaylists = (list) => (list || []).map((item) => ({
  id: String(item.id || ''),
  title: String(item.name || ''),
  cover: https(item.coverImgUrl || item.picUrl),
  trackCount: Number(item.trackCount) || 0,
  specialType: Number(item.specialType) || 0,
  subscribed: !!item.subscribed,
  creator: String((item.creator && item.creator.nickname) || ''),
})).filter((item) => /^\d{3,20}$/.test(item.id) && item.title);

const neteaseAlbums = (list) => (list || []).map((item) => {
  const rawArtists = Array.isArray(item.artists)
    ? item.artists
    : (item.artist && item.artist.name ? [item.artist] : []);
  const artists = rawArtists.map((a) => a && a.name).filter(Boolean);
  return {
    id: String(item.id || ''),
    title: String(item.name || ''),
    cover: https(item.picUrl),
    artist: artists.join(' / '),
    size: Number(item.size) || 0,
  };
}).filter((item) => /^\d{3,20}$/.test(item.id) && item.title);

const neteaseLibrary = async (request, env) => {
  const session = await readSession(request, env, SESSION_COOKIES.netease);
  const uid = Number(session && session.user && session.user.userId) || 0;
  if (!session || !session.cookie || !uid) return null;

  const cookie = mergeCookieHeaders(session.cookie, 'os=pc; appver=2.10.13');
  const [playlistRes, albumRes] = await Promise.allSettled([
    weapiFetch(
      'https://music.163.com/weapi/user/playlist',
      { uid, limit: 100, offset: 0 },
      { cookie, timeout: 9000 }
    ),
    weapiFetch(
      'https://music.163.com/weapi/album/sublist',
      { limit: 100, offset: 0, total: true },
      { cookie, timeout: 9000 }
    ),
  ]);

  const playlists = playlistRes.status === 'fulfilled' && playlistRes.value.data
    ? neteasePlaylists(playlistRes.value.data.playlist)
    : [];
  const albums = albumRes.status === 'fulfilled' && albumRes.value.data
    ? neteaseAlbums(albumRes.value.data.albums)
    : [];

  // 「我喜欢的音乐」保持在最前，其余保留平台顺序
  playlists.sort((a, b) => (b.specialType === 5 ? 1 : 0) - (a.specialType === 5 ? 1 : 0));

  return { uid, playlists, albums };
};

export async function onRequestGet({ request, env }) {
  const source = (new URL(request.url).searchParams.get('source') || 'netease').toLowerCase();

  if (source === 'qq') {
    const session = await readSession(request, env, SESSION_COOKIES.qq);
    if (!session || !session.uin || !session.key) return json({ error: 'login_required' }, 401);
    try {
      const data = await qqLibrary(session);
      return json({ source: 'qq', ...data }, 200, { 'cache-control': 'no-store' });
    } catch (e) {
      return json({ error: 'unavailable' }, 502);
    }
  }

  if (source === 'kugou') {
    const session = await readSession(request, env, SESSION_COOKIES.kugou);
    if (!session || !session.userid || !session.token) return json({ error: 'login_required' }, 401);
    try {
      const data = await kugouLibrary(session);
      return json({ source: 'kugou', ...data }, 200, { 'cache-control': 'no-store' });
    } catch (e) {
      return json({ error: 'unavailable' }, 502);
    }
  }

  if (source !== 'netease') return json({ source, playlists: [], albums: [] }, 200);

  const data = await neteaseLibrary(request, env);
  if (!data) return json({ error: 'login_required' }, 401);
  return json({ source: 'netease', ...data }, 200, { 'cache-control': 'no-store' });
}
