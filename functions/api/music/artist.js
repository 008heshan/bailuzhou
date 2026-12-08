/* ============================================================
   音乐站 · 艺人详情
   按音源返回艺人资料、热门歌曲与专辑列表。
   ============================================================ */
import { json, readSession, mergeCookieHeaders, SESSION_COOKIES } from './_lib/session.js';
import { weapiFetch } from './_lib/weapi.js';
import { qqApi, qqTrack } from './_lib/qq.js';
import { kugouTrack, kugouImage } from './_lib/kugou.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const https = (value) => String(value || '').replace(/^http:/, 'https:');
const qqCover = (mid) => (/^[A-Za-z0-9]{1,64}$/.test(mid || '')
  ? 'https://y.gtimg.cn/music/photo_new/T002R300x300M000' + mid + '.jpg'
  : '');

const neteaseTrack = (song) => {
  const artists = Array.isArray(song.ar) ? song.ar : (Array.isArray(song.artists) ? song.artists : []);
  const album = song.al || song.album || {};
  return {
    source: 'netease',
    id: String(song.id || ''),
    mediaId: '',
    albumId: String(album.id || ''),
    artistId: String((artists[0] && artists[0].id) || ''),
    title: String(song.name || ''),
    artist: artists.map((a) => a && a.name).filter(Boolean).join(' / '),
    artists: artists.map((a) => ({ name: String((a && a.name) || ''), id: String((a && a.id) || '') }))
      .filter((a) => a.name),
    album: String(album.name || ''),
    duration: Number(song.dt || song.duration) || 0,
    fee: Number(song.fee) || 0,
    cover: https(album.picUrl),
  };
};

const neteaseArtist = async (request, env, id, name) => {
  const session = await readSession(request, env, SESSION_COOKIES.netease);
  const cookie = mergeCookieHeaders('os=pc; appver=2.10.13', session && session.cookie ? session.cookie : '');
  let artistId = /^\d{1,20}$/.test(id) ? id : '';

  if (!artistId && name) {
    try {
      const search = await fetch('https://music.163.com/api/search/get?s=' + encodeURIComponent(name)
        + '&type=100&limit=3', {
        headers: { referer: 'https://music.163.com/', 'user-agent': UA, accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      const root = await search.json().catch(() => null);
      const artists = (root && root.result && root.result.artists) || [];
      const hit = artists.find((item) => item && item.name === name) || artists[0];
      if (hit && hit.id) artistId = String(hit.id);
    } catch (e) { /* 继续走失败分支 */ }
  }
  if (!artistId) return null;

  const [detailRes, albumRes] = await Promise.allSettled([
    weapiFetch('https://music.163.com/weapi/v1/artist/' + artistId, {}, { cookie, timeout: 9000 }),
    weapiFetch('https://music.163.com/weapi/artist/albums/' + artistId, {
      limit: 30,
      offset: 0,
      total: true,
    }, { cookie, timeout: 9000 }),
  ]);
  const detail = detailRes.status === 'fulfilled' ? (detailRes.value.data || detailRes.value) : null;
  if (!detail || !detail.artist) return null;
  const albumsRoot = albumRes.status === 'fulfilled' ? (albumRes.value.data || albumRes.value) : null;
  const artist = detail.artist;
  return {
    id: artistId,
    name: String(artist.name || name || ''),
    avatar: https(artist.picUrl || artist.img1v1Url || ''),
    brief: String(artist.briefDesc || '').trim(),
    songCount: Number(artist.musicSize) || 0,
    albumCount: Number(artist.albumSize) || 0,
    songs: (Array.isArray(detail.hotSongs) ? detail.hotSongs : []).map(neteaseTrack).filter((track) => track.id),
    albums: ((albumsRoot && albumsRoot.hotAlbums) || []).map((item) => ({
      id: String(item.id || ''),
      title: String(item.name || ''),
      cover: https(item.picUrl),
      artist: String(artist.name || ''),
      size: Number(item.size) || 0,
    })).filter((item) => /^\d{3,20}$/.test(item.id) && item.title),
  };
};

const qqFindSinger = async (name) => {
  if (!name) return '';
  try {
    const res = await fetch('https://c.y.qq.com/splcloud/fcgi-bin/smartbox_new.fcg?format=json&key='
      + encodeURIComponent(name), {
      headers: { referer: 'https://y.qq.com/', 'user-agent': UA, accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    const root = await res.json().catch(() => null);
    const list = (root && root.data && root.data.singer && root.data.singer.itemlist) || [];
    const hit = list.find((item) => item && String(item.name).toLowerCase() === name.toLowerCase()) || list[0];
    const mid = hit && hit.mid;
    return /^[A-Za-z0-9]{1,64}$/.test(mid || '') ? mid : '';
  } catch (e) {
    return '';
  }
};

const qqArtist = async (request, env, id, name) => {
  const session = await readSession(request, env, SESSION_COOKIES.qq);
  const creds = session || null;
  const mid = /^[A-Za-z0-9]{1,64}$/.test(id) ? id : await qqFindSinger(name);
  if (!mid) return null;

  const [detailRes, songsRes, albumRes] = await Promise.allSettled([
    qqApi('music.musichallSinger.SingerInfoInter', 'GetSingerDetail', {
      singer_mids: [mid],
      pic: 1,
      group_singer: 0,
      wiki_singer: 0,
      ex_singer: 1,
    }, creds),
    qqApi('musichall.song_list_server', 'GetSingerSongList', {
      singerMid: mid,
      begin: 0,
      num: 50,
      order: 1,
    }, creds),
    qqApi('music.musichallAlbum.AlbumListServer', 'GetAlbumList', {
      singerMid: mid,
      order: 0,
      begin: 0,
      num: 30,
      songNumTag: 0,
      singerID: 0,
    }, creds),
  ]);

  const detailRoot = detailRes.status === 'fulfilled' ? detailRes.value : null;
  const detailBlock = detailRoot && detailRoot.req_0;
  const detailData = detailBlock && detailBlock.data;
  const singer = detailData && Array.isArray(detailData.singer_list) ? detailData.singer_list[0] : null;
  if (!singer) return null;
  const basic = singer.basic_info || {};
  const extra = singer.ex_info || {};
  const pic = (singer.pic && (singer.pic.pic || singer.pic.big_white)) || '';

  const songsRoot = songsRes.status === 'fulfilled' ? songsRes.value : null;
  const songsBlock = songsRoot && songsRoot.req_0;
  const songsData = songsBlock && songsBlock.data;
  const songs = ((songsData && songsData.songList) || [])
    .map((row) => qqTrack(row && row.songInfo))
    .filter((track) => track && track.id);

  const albumRoot = albumRes.status === 'fulfilled' ? albumRes.value : null;
  const albumBlock = albumRoot && albumRoot.req_0;
  const albumData = albumBlock && albumBlock.data;
  const albums = ((albumData && albumData.albumList) || []).map((item) => {
    const albumMid = String(item.albumMid || '');
    if (!/^[A-Za-z0-9]{1,64}$/.test(albumMid)) return null;
    return {
      id: 'album:' + albumMid,
      title: String(item.albumName || ''),
      cover: qqCover(albumMid),
      artist: String(item.singerName || basic.name || ''),
      size: Number(item.totalNum) || 0,
    };
  }).filter(Boolean);

  return {
    id: mid,
    name: String(basic.name || name || ''),
    avatar: https(pic) || ('https://y.gtimg.cn/music/photo_new/T001R300x300M000' + mid + '.jpg'),
    brief: String(extra.desc || '').trim(),
    songCount: Number(songsData && songsData.totalNum) || songs.length,
    albumCount: Number(albumData && albumData.total) || albums.length,
    songs,
    albums,
  };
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

const kugouArtist = async (id, name) => {
  let singerId = /^\d{1,20}$/.test(id) ? id : '';
  if (!singerId && name) {
    try {
      const res = await fetch('https://msearchretry.kugou.com/api/v3/search/singer?format=json&page=1&pagesize=5&keyword='
        + encodeURIComponent(name), {
        headers: { referer: 'https://m.kugou.com/', 'user-agent': UA, accept: 'application/json' },
        signal: AbortSignal.timeout(8000),
      });
      const root = await res.json().catch(() => null);
      const list = (root && root.data) || [];
      const hit = list.find((item) => item && String(item.singername).toLowerCase() === name.toLowerCase()) || list[0];
      if (hit && hit.singerid) singerId = String(hit.singerid);
    } catch (e) { /* 继续走失败分支 */ }
  }
  if (!singerId) return null;

  const [info, songData, albumData] = await Promise.all([
    kugouGet('singer/info?singerid=' + encodeURIComponent(singerId)),
    kugouGet('singer/song?singerid=' + encodeURIComponent(singerId) + '&page=1&pagesize=50'),
    kugouGet('singer/album?singerid=' + encodeURIComponent(singerId) + '&page=1&pagesize=30'),
  ]);
  const avatar = kugouImage(info.imgurl);
  const displayName = String(info.singername || name || '');
  const songs = ((songData && songData.info) || [])
    .map((row) => kugouTrack(row, avatar))
    .filter((track) => track && track.id);
  const albums = ((albumData && albumData.info) || []).map((item) => {
    const albumId = String(item.albumid || '');
    if (!/^\d{1,20}$/.test(albumId)) return null;
    return {
      id: 'album:' + albumId,
      title: String(item.albumname || ''),
      cover: kugouImage(item.imgurl),
      artist: displayName,
      size: Number(item.songcount) || 0,
    };
  }).filter(Boolean);

  return {
    id: singerId,
    name: displayName,
    avatar,
    brief: String(info.intro || info.profile || '').trim(),
    songCount: Number(info.songcount) || songs.length,
    albumCount: Number(info.albumcount) || albums.length,
    songs,
    albums,
  };
};

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const source = (params.get('source') || 'netease').toLowerCase();
  const id = String(params.get('id') || '').trim().slice(0, 64);
  const name = String(params.get('name') || '').trim().slice(0, 64);
  if (!id && !name) return json({ error: 'bad_request' }, 400);

  try {
    let data = null;
    if (source === 'qq') data = await qqArtist(request, env, id, name);
    else if (source === 'kugou') data = await kugouArtist(id, name);
    else if (source === 'netease') data = await neteaseArtist(request, env, id, name);
    else return json({ error: 'unsupported' }, 400);
    if (!data) return json({ error: 'unavailable' }, 404);
    return json({ source, ...data }, 200, { 'cache-control': 'public, max-age=300' });
  } catch (e) {
    return json({ error: 'unavailable' }, 502);
  }
}
