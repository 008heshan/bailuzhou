/* ============================================================
   音乐站 · 歌单 / 榜单详情
   把平台歌单展开成站点统一的曲目结构，交给前端队列播放。
   ============================================================ */
import { json, readSession, mergeCookieHeaders, SESSION_COOKIES } from './_lib/session.js';
import { weapiFetch } from './_lib/weapi.js';
import { kugouRankSongs, kugouCloudTracks } from './_lib/kugou.js';
import { qqPlaylistTracks } from './_lib/qq.js';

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

const qqToplist = async (topid, limit) => {
  const url = 'https://c.y.qq.com/v8/fcg-bin/fcg_v8_toplist_cp.fcg?topid=' + encodeURIComponent(topid)
    + '&page=detail&type=top&tpl=3&format=json&inCharset=utf8&outCharset=utf-8&song_begin=0&song_num=' + limit;
  const res = await fetch(url, {
    headers: { referer: 'https://y.qq.com/', 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const root = await res.json();
  const list = (root && root.songlist) || [];
  return list.map((row) => {
    const song = row && row.data;
    if (!song) return null;
    const mid = String(song.songmid || song.mid || '');
    if (!/^[A-Za-z0-9]{1,64}$/.test(mid)) return null;
    const singers = Array.isArray(song.singer) ? song.singer.map((s) => s && s.name).filter(Boolean) : [];
    return {
      source: 'qq',
      id: mid,
      mediaId: String(song.media_mid || (song.file && song.file.media_mid) || mid),
      albumId: String(song.albumid || ''),
      title: String(song.songname || ''),
      artist: singers.join(' / '),
      album: String(song.albumname || ''),
      duration: (Number(song.interval) || 0) * 1000,
      fee: song.pay && Number(song.pay.payplay) === 1 ? 1 : 0,
      cover: song.albummid ? 'https://y.gtimg.cn/music/photo_new/T002R300x300M000' + song.albummid + '.jpg' : '',
    };
  }).filter(Boolean);
};

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const source = (params.get('source') || 'netease').toLowerCase();
  const id = String(params.get('id') || '').trim();
  const limit = Math.max(1, Math.min(200, Number(params.get('limit')) || 100));
  if (!id) return json({ error: 'bad_id' }, 400);

  if (source === 'qq') {
    if (id.startsWith('tid:') || id.startsWith('liked:')) {
      const session = await readSession(request, env, SESSION_COOKIES.qq);
      if (!session || !session.uin || !session.key) return json({ error: 'login_required' }, 401);
      try {
        const songs = await qqPlaylistTracks(session, id, limit);
        return json({ source, id, songs }, 200, { 'cache-control': 'no-store' });
      } catch (e) {
        if (e && e.message === 'login_required') return json({ error: 'login_required' }, 401);
        return json({ error: 'unavailable' }, 502);
      }
    }
    if (!/^\d{1,12}$/.test(id)) return json({ error: 'bad_id' }, 400);
    try {
      const songs = await qqToplist(id, limit);
      return json({ source, id, songs }, 200, { 'cache-control': 'public, max-age=300' });
    } catch (e) {
      return json({ error: 'unavailable' }, 502);
    }
  }

  if (source === 'kugou') {
    if (id.startsWith('list:') || id.startsWith('album:')) {
      const session = await readSession(request, env, SESSION_COOKIES.kugou);
      if (!session || !session.userid || !session.token) return json({ error: 'login_required' }, 401);
      const listid = id.replace(/^(list|album):/, '');
      try {
        const songs = await kugouCloudTracks(session, listid, limit);
        return json({ source, id, songs }, 200, { 'cache-control': 'no-store' });
      } catch (e) {
        if (e && e.message === 'login_required') return json({ error: 'login_required' }, 401);
        return json({ error: 'unavailable' }, 502);
      }
    }
    try {
      const songs = await kugouRankSongs(id, limit);
      return json({ source, id, songs }, 200, { 'cache-control': 'public, max-age=300' });
    } catch (e) {
      return json({ error: 'unavailable' }, 502);
    }
  }

  const session = await readSession(request, env, SESSION_COOKIES.netease);

  if (id === 'daily') {
    if (!session || !session.cookie) return json({ error: 'login_required' }, 401);
    try {
      const cookie = mergeCookieHeaders(session.cookie, 'os=pc; appver=2.10.13');
      const { data } = await weapiFetch(
        'https://music.163.com/weapi/v1/discovery/recommend/songs',
        {},
        { cookie, timeout: 9000 }
      );
      const songs = neteaseSongs((data && (data.recommend || data.dailySongs)) || []);
      return json({ source: 'netease', id, songs }, 200, { 'cache-control': 'no-store' });
    } catch (e) {
      return json({ error: 'unavailable' }, 502);
    }
  }

  if (!/^\d{3,20}$/.test(id)) return json({ error: 'bad_id' }, 400);
  try {
    // 私密歌单 / 自己的歌单必须带登录 Cookie，否则歌单详情会返回空
    const cookie = mergeCookieHeaders('os=pc; appver=2.10.13', session && session.cookie ? session.cookie : '');
    const { data } = await weapiFetch(
      'https://music.163.com/weapi/v6/playlist/detail',
      { id, n: limit, s: 8 },
      { cookie, timeout: 9000 }
    );
    const playlist = data && data.playlist;
    if (!playlist) return json({ error: 'unavailable' }, 404);
    let tracks = Array.isArray(playlist.tracks) ? playlist.tracks : [];
    // 有些私密歌单详情只回 trackIds，不带完整的 tracks：按 id 再补一次歌曲详情
    if (!tracks.length && Array.isArray(playlist.trackIds) && playlist.trackIds.length) {
      const ids = playlist.trackIds.map((item) => item && item.id).filter(Boolean).slice(0, limit);
      if (ids.length) {
        try {
          const detailRes = await fetch('https://music.163.com/api/song/detail?ids=[' + ids.join(',') + ']', {
            headers: { referer: 'https://music.163.com/', 'user-agent': UA, accept: 'application/json' },
            signal: AbortSignal.timeout(9000),
          });
          if (detailRes.ok) {
            const detail = await detailRes.json().catch(() => null);
            tracks = (detail && detail.songs) || [];
          }
        } catch (e) { /* 保留空列表 */ }
      }
    }
    return json({
      source: 'netease',
      id,
      title: String(playlist.name || ''),
      cover: https(playlist.coverImgUrl),
      songs: neteaseSongs(tracks),
    }, 200, { 'cache-control': 'no-store' });
  } catch (e) {
    return json({ error: 'unavailable' }, 502);
  }
}
