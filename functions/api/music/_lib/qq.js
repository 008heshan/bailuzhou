/* ============================================================
   QQ 音乐公开接口封装
   搜索 / 歌词匿名可用；会员曲目需要登录后的 qqmusic_key。
   ============================================================ */
import { decryptQrc, parseQrc } from './qrc.js';
import { wordLinesToLrc } from './wordlyric.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const REFERER = 'https://y.qq.com/';
const https = (value) => String(value || '').replace(/^http:/, 'https:');
const ALLOW = new Set([
  'qqmusic_key', 'qm_keyst', 'qqmusic_uin', 'uin', 'p_uin', 'wxuin',
  'tmeLoginType', 'login_type', 'skey', 'p_skey', 'psrf_qqunionid', 'psrf_qqopenid',
]);

export const hash33 = (value, seed = 5381) => {
  let hash = seed;
  for (let i = 0; i < value.length; i += 1) hash = (hash * 33 + value.charCodeAt(i)) & 0x7fffffff;
  return hash;
};

const parsePairs = (raw) => {
  const text = String(raw || '').trim()
    .replace(/^cookie:\s*/i, '')
    .replace(/[\r\n]+/g, ' ');
  if (!text) return [];
  if (!text.includes('=') && !text.includes(';')) return [['qqmusic_key', text]];
  return text.split(';').map((part) => {
    const i = part.indexOf('=');
    if (i <= 0) return null;
    return [part.slice(0, i).trim(), part.slice(i + 1).trim()];
  }).filter(Boolean);
};

export const normalizeQqCookie = (raw) => {
  const pairs = parsePairs(raw);
  const map = new Map();
  pairs.forEach(([name, value]) => {
    if (!name || !value || !ALLOW.has(name) || map.has(name)) return;
    map.set(name, name + '=' + value);
  });
  const key = map.get('qqmusic_key') || map.get('qm_keyst') || '';
  const uinRaw = map.get('qqmusic_uin') || map.get('uin') || map.get('p_uin') || map.get('wxuin') || '';
  const uinMatch = /(\d{1,20})/.exec(uinRaw);
  const uin = uinMatch ? uinMatch[1] : '';
  const typeRaw = map.get('tmeLoginType') || map.get('login_type') || '';
  const typeMatch = /(\d{1,2})/.exec(typeRaw);
  const loginType = typeMatch ? Number(typeMatch[1]) : (key && key.startsWith('W_X') ? 1 : 2);
  return {
    cookie: Array.from(map.values()).join('; '),
    key: key ? key.slice(key.indexOf('=') + 1) : '',
    uin,
    loginType,
  };
};

const request = async (payload, cookie) => {
  const res = await fetch('https://u.y.qq.com/cgi-bin/musicu.fcg', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      referer: REFERER,
      'user-agent': UA,
      ...(cookie ? { cookie } : {}),
    },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  return res.json();
};

export const qqApi = (module, method, param, creds, desktop = true) => {
  const comm = {
    ct: desktop ? 19 : 24,
    cv: desktop ? 2201 : 0,
    uin: (creds && creds.uin) || '0',
  };
  if (!desktop) {
    comm.loginflag = 1;
    comm.platform = '20';
  }
  if (creds && creds.key) {
    comm.authst = creds.key;
    comm.g_tk = hash33(creds.key);
    comm.tmeLoginType = creds.loginType;
  }
  return request({
    comm,
    req_0: { module, method, param },
  }, creds && creds.cookie);
};

const blockResult = (root) => {
  if (!root || Number(root.code) !== 0 || !root.req_0) return { code: -1, data: null };
  return { code: Number(root.req_0.code) || 0, data: root.req_0.data || null };
};

const profileField = (data, fields) => {
  for (const field of fields) {
    if (data && typeof data[field] === 'string' && data[field].trim()) return data[field].trim();
  }
  for (const box of ['info', 'userInfo', 'userinfo', 'base']) {
    const child = data && data[box];
    if (!child || typeof child !== 'object') continue;
    for (const field of fields) {
      if (typeof child[field] === 'string' && child[field].trim()) return child[field].trim();
    }
    const base = child.base;
    if (base && typeof base === 'object') {
      for (const field of fields) {
        if (typeof base[field] === 'string' && base[field].trim()) return base[field].trim();
      }
    }
  }
  return '';
};

export const fetchQqProfile = async (creds) => {
  if (!creds || !creds.uin || !creds.key) return null;
  try {
    const root = await qqApi('music.UserInfo.userInfoServer', 'GetLoginUserInfo', {}, creds);
    const { code, data } = blockResult(root);
    if (code !== 0 || !data) return null;
    const identity = String(data.musicid || data.str_musicid || '').replace(/\D/g, '');
    if (identity && identity !== creds.uin) return null;
    return data;
  } catch (e) {
    return null;
  }
};

export const qqUser = (profile, creds) => {
  let avatar = profileField(profile, ['headurl', 'headUrl', 'logo', 'avatarUrl', 'avatar']);
  if (avatar.startsWith('//')) avatar = 'https:' + avatar;
  if (/^http:\/\//.test(avatar)) avatar = 'https:' + avatar.slice(5);
  return {
    nickname: profileField(profile, ['nick', 'nickname', 'nickName']) || 'QQ 音乐用户',
    avatar: avatar || '',
    vipType: 0,
    userId: Number(creds.uin) || 0,
  };
};

/* ---------- App 扫码登录（DangoMusic 策略） ---------- */

export const qqCreateQr = async () => {
  const root = await request({
    comm: { ct: 23, cv: 0 },
    req_0: {
      module: 'music.login.LoginServer',
      method: 'CreateQRCode',
      param: { tmeAppID: 'qqmusic', ct: 19, cv: 2201 },
    },
  }, '');
  const block = root && root.req_0;
  const data = block && block.data;
  if (Number(root && root.code) !== 0 || Number(block && block.code) !== 0 || !data) {
    throw new Error('qr_failed');
  }
  const qrcodeId = String(data.qrcodeID || '').trim();
  const image = String(data.qrcode || '').trim();
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(qrcodeId) || !/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(image)) {
    throw new Error('qr_failed');
  }
  return { qrcodeId, image, expiresIn: 180 };
};

export const qqQrLogin = async ({ uin, ticket, qrcodeId }) => {
  const musicid = Number(String(uin || '').replace(/\D/g, ''));
  if (!Number.isSafeInteger(musicid) || musicid <= 0) throw new Error('exchange_failed');
  if (!ticket || /[;\r\n]/.test(ticket)) throw new Error('exchange_failed');
  if (!/^[A-Za-z0-9_-]{1,256}$/.test(qrcodeId)) throw new Error('exchange_failed');

  const root = await request({
    comm: { ct: 19, cv: 2201, tmeLoginType: 6 },
    req_0: {
      module: 'music.login.LoginServer',
      method: 'Login',
      param: { musicid, qrCodeID: qrcodeId, token: ticket, loginType: 6, needCookie: 1 },
    },
  }, '');
  const block = root && root.req_0;
  const data = block && block.data;
  if (Number(root && root.code) !== 0 || Number(block && block.code) !== 0 || !data) {
    throw new Error('exchange_failed');
  }
  const id = String(data.musicid || data.str_musicid || musicid).replace(/\D/g, '');
  const key = String(data.musickey || '').trim();
  if (!/^\d{5,20}$/.test(id) || !key || /[;\r\n]/.test(key)) throw new Error('exchange_failed');
  const loginType = Number(data.loginType) || (key.startsWith('W_X') ? 1 : 2);
  return {
    data,
    uin: id,
    key,
    loginType,
    encryptUin: String(data.encryptUin || '').trim(),
    cookie: 'qqmusic_uin=' + id + '; qqmusic_key=' + key + '; tmeLoginType=' + loginType,
  };
};

const c6EncryptedUin = async (uin) => {
  try {
    const url = 'https://c6.y.qq.com/rsc/fcgi-bin/fcg_get_profile_homepage.fcg'
      + '?format=json&cid=205360838&ct=20&cv=4747474&userid=' + encodeURIComponent(uin);
    const res = await fetch(url, {
      headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return '';
    const root = await res.json().catch(() => null);
    const creator = root && root.data && root.data.creator;
    return creator && typeof creator.encrypt_uin === 'string' ? creator.encrypt_uin.trim() : '';
  } catch (e) {
    return '';
  }
};

export const fetchQqEncryptedUin = async (creds) => {
  const cached = creds && (creds.encryptUin || creds.encrypt_uin);
  if (typeof cached === 'string' && cached.trim()) return cached.trim();
  try {
    const root = await qqApi('music.UserInfo.userInfoServer', 'GetLoginUserInfo', {}, creds);
    const { code, data } = blockResult(root);
    if (code === 0 && data) {
      const boxes = [data, data.info, data.info && data.info.base, data.userInfo, data.base];
      for (const box of boxes) {
        if (!box || typeof box !== 'object') continue;
        const value = box.encrypt_uin || box.encryptUin || box.encryptedUin;
        if (typeof value === 'string' && value.trim()) return value.trim();
      }
    }
  } catch (e) { /* 回退到公开主页接口 */ }
  return c6EncryptedUin(creds && creds.uin);
};

/* ---------- 曲目结构 ---------- */

const qqCover = (albumMid, fallback) => (
  /^[A-Za-z0-9]{1,64}$/.test(albumMid || '')
    ? 'https://y.gtimg.cn/music/photo_new/T002R300x300M000' + albumMid + '.jpg'
    : (fallback || '')
);

export const qqTrack = (song, fallbackCover = '') => {
  if (!song || typeof song !== 'object') return null;
  const info = song.songInfo || song.track_info || song;
  const mid = String(info.songmid || info.mid || '');
  if (!/^[A-Za-z0-9]{1,64}$/.test(mid)) return null;
  const media = String(info.strMediaMid || info.media_mid || (info.file && info.file.media_mid) || mid);
  const albumMid = String(info.albummid || info.album_mid || (info.album && info.album.mid) || '');
  const singers = Array.isArray(info.singer)
    ? info.singer.map((item) => item && item.name).filter(Boolean)
    : [];
  const firstSinger = Array.isArray(info.singer) && info.singer[0] ? info.singer[0] : null;
  const album = String(info.albumname || info.album_name
    || (info.album && (info.album.name || info.album.title)) || '');
  const seconds = Number(info.interval) || 0;
  const duration = seconds > 0 ? seconds * 1000 : (Number(info.duration) || 0);
  const pay = info.pay || {};
  return {
    source: 'qq',
    id: mid,
    mediaId: media,
    albumId: albumMid,
    artistId: String((firstSinger && firstSinger.mid) || ''),
    title: String(info.songname || info.name || info.title || ''),
    artist: singers.join(' / '),
    artists: (Array.isArray(info.singer) ? info.singer : [])
      .map((item) => ({ name: String((item && item.name) || ''), id: String((item && item.mid) || '') }))
      .filter((item) => item.name),
    album,
    duration,
    fee: Number(pay.payplay) === 1 || Number(info.fee) === 1 ? 1 : 0,
    cover: qqCover(albumMid, fallbackCover),
  };
};

/* ---------- 我的音乐库 ---------- */

const qqPlaylistEntry = (item, ownerUin, subscribed) => {
  if (!item || typeof item !== 'object') return null;
  const tid = Number(item.tid ?? item.id) || 0;
  const dirid = Number(item.dirId ?? item.dirid) || 0;
  const liked = dirid === 201;
  if (!liked && tid <= 0) return null;
  const cover = item.picurl || item.picUrl || item.logo
    || (item.cover && (item.cover.default_url || item.cover.medium_url)) || item.bigpicUrl || '';
  const creator = (item.creator && (item.creator.nick || item.creator.name)) || '';
  return {
    id: liked ? 'liked:' + ownerUin : 'tid:' + tid,
    title: String(item.title || item.dirName || item.name || (liked ? '我喜欢的音乐' : '')),
    cover: https(cover),
    trackCount: Number(item.song_cnt ?? item.songNum ?? item.songnum) || 0,
    specialType: liked ? 5 : 0,
    subscribed: !!subscribed,
    creator,
  };
};

const qqAlbumEntry = (item) => {
  if (!item || typeof item !== 'object') return null;
  const mid = String(item.mid || item.albummid || item.pmid || '');
  if (!/^[A-Za-z0-9]{1,64}$/.test(mid)) return null;
  const title = String(item.name || item.albumname || '').trim();
  if (!title) return null;
  const authors = [].concat(item.authors || item.singer || [])
    .map((author) => author && (author.name || author.author_name || author))
    .filter((name) => typeof name === 'string' && name.trim());
  return {
    id: 'album:' + mid,
    title,
    cover: qqCover(mid, https(item.picurl || item.picUrl || '')),
    artist: authors.join(' / '),
    size: Number(item.songnum ?? item.song_cnt ?? item.song_count) || 0,
  };
};

const paged = async (call, from, limit = 5) => {
  const rows = [];
  for (let page = 0; page < limit; page += 1) {
    const data = await call(rows.length);
    if (!data || typeof data !== 'object') break;
    const list = Array.isArray(data.v_list) ? data.v_list : [];
    rows.push(...list);
    if (!list.length || Number(data.hasmore) === 0) break;
  }
  return rows;
};

export const qqLibrary = async (creds) => {
  if (!creds || !creds.uin) return { playlists: [], albums: [] };
  const uin = String(creds.uin);

  const [createdRes, encrypted] = await Promise.all([
    qqApi('music.musicasset.PlaylistBaseRead', 'GetPlaylistByUin', { uin }, creds).catch(() => null),
    fetchQqEncryptedUin(creds).catch(() => ''),
  ]);

  const created = [];
  const createdBlock = createdRes && createdRes.req_0;
  const createdData = createdBlock && createdBlock.data;
  if (Number(createdRes && createdRes.code) === 0 && Number(createdBlock && createdBlock.code) === 0 && createdData) {
    (Array.isArray(createdData.v_playlist) ? createdData.v_playlist : []).forEach((item) => {
      const entry = qqPlaylistEntry(item, uin, false);
      if (entry) created.push(entry);
    });
  }
  if (!created.some((item) => item.specialType === 5)) {
    created.unshift({
      id: 'liked:' + uin,
      title: '我喜欢的音乐',
      cover: '',
      trackCount: 0,
      specialType: 5,
      subscribed: false,
      creator: '',
    });
  }

  const collected = [];
  const albums = [];
  if (encrypted) {
    const [favRes, albumRes] = await Promise.allSettled([
      paged((offset) => qqApi(
        'music.musicasset.PlaylistFavRead',
        'CgiGetPlaylistFavInfo',
        { uin: encrypted, offset, size: 100 },
        creds
      ).then((root) => blockResult(root).data)),
      paged((offset) => qqApi(
        'music.musicasset.AlbumFavRead',
        'CgiGetAlbumFavInfo',
        { euin: encrypted, offset, size: 100 },
        creds
      ).then((root) => blockResult(root).data)),
    ]);
    if (favRes.status === 'fulfilled') {
      favRes.value.forEach((item) => {
        const entry = qqPlaylistEntry(item, uin, true);
        if (entry) collected.push(entry);
      });
    }
    if (albumRes.status === 'fulfilled') {
      albumRes.value.forEach((item) => {
        const entry = qqAlbumEntry(item);
        if (entry) albums.push(entry);
      });
    }
  }

  const playlists = [];
  const seen = new Set();
  created.concat(collected).forEach((item) => {
    if (seen.has(item.id)) return;
    seen.add(item.id);
    playlists.push(item);
  });
  playlists.sort((a, b) => (b.specialType === 5 ? 1 : 0) - (a.specialType === 5 ? 1 : 0));

  return { playlists, albums };
};

export const qqPlaylistTracks = async (creds, id, limit = 200) => {
  let disstid = 0;
  let dirid = 0;
  let encHost = '';
  if (id.startsWith('liked:')) {
    dirid = 201;
    encHost = await fetchQqEncryptedUin(creds);
    if (!encHost) throw new Error('login_required');
  } else if (id.startsWith('tid:')) {
    disstid = Number(id.slice(4));
    if (!Number.isSafeInteger(disstid) || disstid <= 0) throw new Error('bad_id');
  } else {
    throw new Error('bad_id');
  }

  const songs = [];
  let offset = 0;
  for (let page = 0; page < 10 && songs.length < limit; page += 1) {
    const param = {
      disstid,
      dirid,
      song_begin: offset,
      song_num: Math.min(100, limit - songs.length),
      userinfo: true,
      tag: true,
      orderlist: true,
    };
    if (encHost) param.enc_host_uin = encHost;
    const root = await qqApi('music.srfDissInfo.DissInfo', 'CgiGetDiss', param, creds);
    const { code, data } = blockResult(root);
    if (code !== 0 || !data) throw new Error('unavailable');
    const rows = Array.isArray(data.songlist) ? data.songlist : [];
    rows.forEach((row) => {
      const track = qqTrack(row);
      if (track) songs.push(track);
    });
    offset += rows.length;
    const total = Number(data.total_song_num) || 0;
    if (!rows.length || (total > 0 && offset >= total) || Number(data.hasmore) === 0) break;
  }
  return songs;
};

export const qqAlbumTracks = async (mid, creds) => {
  if (!/^[A-Za-z0-9]{1,64}$/.test(mid || '')) throw new Error('bad_id');
  const cover = qqCover(mid, '');
  const songs = [];
  let begin = 0;
  for (let page = 0; page < 10; page += 1) {
    const root = await qqApi('music.musichallAlbum.AlbumSongList', 'GetAlbumSongList', {
      albumMid: mid,
      albumID: 0,
      begin,
      num: 100,
      order: 2,
    }, creds);
    const { code, data } = blockResult(root);
    if (code !== 0 || !data) throw new Error('unavailable');
    const rows = Array.isArray(data.songList) ? data.songList : [];
    rows.forEach((row) => {
      const track = qqTrack(row && (row.songInfo || row), cover);
      if (track) songs.push(track);
    });
    begin += rows.length;
    const total = Number(data.totalNum) || 0;
    if (!rows.length || (total > 0 && begin >= total) || rows.length < 100) break;
  }
  return songs;
};

export const qqSearch = async (q) => {
  const url = 'https://c.y.qq.com/soso/fcgi-bin/client_search_cp?format=json&p=1&n=30&w=' + encodeURIComponent(q);
  const res = await fetch(url, {
    headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const root = await res.json();
  const list = (root.data && root.data.song && root.data.song.list) || [];
  return list.map((song) => {
    const mid = String(song.songmid || song.mid || '');
    if (!/^[A-Za-z0-9]{1,64}$/.test(mid)) return null;
    const media = String(song.strMediaMid || song.media_mid || (song.file && song.file.media_mid) || mid);
    const albumMid = String(song.albummid || (song.album && song.album.mid) || '');
    const album = String(song.albumname || (song.album && (song.album.name || song.album.title)) || '');
    const singers = Array.isArray(song.singer) ? song.singer.map((x) => x && x.name).filter(Boolean) : [];
    const firstSinger = Array.isArray(song.singer) && song.singer[0] ? song.singer[0] : null;
    return {
      source: 'qq',
      id: mid,
      mediaId: media,
      albumId: albumMid,
      artistId: String((firstSinger && firstSinger.mid) || ''),
      title: String(song.songname || song.title || song.name || ''),
      artist: singers.join(' / '),
      artists: (Array.isArray(song.singer) ? song.singer : [])
        .map((item) => ({ name: String((item && item.name) || ''), id: String((item && item.mid) || '') }))
        .filter((item) => item.name),
      album,
      duration: (Number(song.interval) || 0) * 1000,
      fee: song.pay && Number(song.pay.payplay) === 1 ? 1 : 0,
      cover: albumMid ? 'https://y.gtimg.cn/music/photo_new/T002R300x300M000' + albumMid + '.jpg' : '',
    };
  }).filter(Boolean);
};

const safeUrl = (candidate) => {
  try {
    const url = new URL(String(candidate).replace(/^http:/, 'https:'));
    if (url.protocol !== 'https:' || !url.hostname) return '';
    if (!/\.(mp3|flac|m4a)$/i.test(url.pathname)) return '';
    if (!/(^|\.)(qqmusic\.qq\.com|qq\.com|gtimg\.cn)$/i.test(url.hostname)) return '';
    return url.toString();
  } catch (e) {
    return '';
  }
};

export const qqSongUrl = async (mid, mediaId, creds) => {
  if (!/^[A-Za-z0-9]{1,64}$/.test(mid)) return null;
  const media = /^[A-Za-z0-9]{1,64}$/.test(mediaId || '') ? mediaId : mid;
  const files = [
    ['M800', 'mp3'],
    ['M500', 'mp3'],
  ];
  const guid = String(Math.floor(Math.random() * 1e10));
  const param = {
    guid,
    uin: (creds && creds.uin) || '0',
    ctx: 0,
    filename: files.map(([prefix, ext]) => prefix + media + '.' + ext),
    songmid: files.map(() => mid),
    songtype: files.map(() => 0),
  };

  for (const desktop of [true, false]) {
    try {
      const root = await qqApi(
        desktop ? 'music.vkey.GetVkey' : 'vkey.GetVkeyServer',
        desktop ? 'UrlGetVkey' : 'CgiGetVkey',
        param,
        creds,
        desktop
      );
      const { code, data } = blockResult(root);
      if (code !== 0 || !data) continue;
      const hosts = Array.isArray(data.sip) ? data.sip.filter((x) => typeof x === 'string') : [];
      const rows = Array.isArray(data.midurlinfo) ? data.midurlinfo : [];
      for (const row of rows) {
        if (!row || (row.result && Number(row.result) !== 0) || !row.purl) continue;
        const purl = String(row.purl);
        const candidates = /^https?:\/\//.test(purl)
          ? [purl]
          : [
            ...hosts.map((host) => {
              try { return new URL(purl, host).toString(); } catch (e) { return ''; }
            }),
            'https://isure.stream.qqmusic.qq.com/' + purl.replace(/^\//, ''),
          ];
        for (const candidate of candidates) {
          const url = safeUrl(candidate);
          if (url) return url;
        }
      }
    } catch (e) {
      /* 换下一种请求方式 */
    }
  }
  return null;
};

export const qqLyric = async (mid) => {
  const url = 'https://c.y.qq.com/lyric/fcgi-bin/fcg_query_lyric_new.fcg?format=json&nobase64=1&songmid=' + encodeURIComponent(mid);
  let lrc = '';
  let tlyric = '';
  let words = [];

  const [lrcResult, qrcResult] = await Promise.allSettled([
    fetch(url, {
      headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    }).then((res) => (res.ok ? res.json() : null)),
    (async () => {
      const payload = {
        'music.musichallSong.PlayLyricInfo.GetPlayLyricInfo': {
          method: 'GetPlayLyricInfo',
          module: 'music.musichallSong.PlayLyricInfo',
          param: { songMID: mid, qrc: 1, crypt: 0 },
        },
      };
      const res = await fetch('https://u.y.qq.com/cgi-bin/musicu.fcg?pcachetime=' + Date.now(), {
        method: 'POST',
        headers: { 'content-type': 'application/json', referer: REFERER, 'user-agent': UA },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) return null;
      return res.json();
    })(),
  ]);

  if (lrcResult.status === 'fulfilled' && lrcResult.value) {
    const data = lrcResult.value;
    lrc = typeof data.lyric === 'string' ? data.lyric : '';
    tlyric = typeof data.trans === 'string' ? data.trans : '';
  }

  if (qrcResult.status === 'fulfilled' && qrcResult.value) {
    try {
      const block = qrcResult.value['music.musichallSong.PlayLyricInfo.GetPlayLyricInfo'];
      const data = block && block.data;
      if (data && Number(data.qrc) === 1 && typeof data.lyric === 'string'
        && /^[0-9a-f]+$/i.test(data.lyric)) {
        const xml = await decryptQrc(data.lyric);
        words = parseQrc(xml);
        // QRC 自带正文，LRC 接口失败时也能兜底
        if (!lrc && words.length) lrc = wordLinesToLrc(words);
      }
    } catch (e) {
      words = [];
    }
  }

  return { lrc, tlyric, words };
};
