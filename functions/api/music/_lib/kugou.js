/* ============================================================
   酷狗音乐：搜索 / 歌词匿名可用；播放优先用登录 Cookie 的网页接口，
   拿不到再退回手机端 guest 接口（免费曲目）。
   ============================================================ */
import { getSetCookies } from './session.js';
import { decryptKrc, parseKrc, wordLinesToLrc } from './wordlyric.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const REFERER = 'https://m.kugou.com/';
const WEB_SIGN_KEY = 'NVPh5oo715z5DIWAeQlhMDsWXXQV4hwt';
const LOGIN_MODULUS = 'B1B1EC76A1BBDBF0D18E8CD9A87E53FA3881E2F004C67C9DDA2CA677DBEFA3D61DF8463FE12D84FF4B4699E02C9D41CAB917F5A8FB9E35580C4BDF97763A0420A476295D763EE10174E6F9EBF7DF8A77BA5B20CDA4EE705DEF5BBA3C88567B9656E52C9CD5CD95CA735FF2D25F762B133273EEEB7B4F3EA8B6DA29040F3B67CD';
const LOGIN_COOKIES = new Set([
  't', 'KugooID', 'KuGoo', 'kg_dfid', 'kg_mid', 'dfid', 'userid', 'token',
  'kg_ukey', 'ukey', 'KugouMusic', 'NickName', 'nickname', 'kg_music_together',
]);
const ALLOW = new Set([
  'KuGoo', 'kg_dfid', 'kg_mid', 'kg_music_together', 'kg_mid_1', 'KugouMusic',
  'kg_hq_mid', 'kg_ukey', 'ukey', 'token', 'userid', 'dfid',
]);

/* 标准 MD5（Web Crypto 不提供 MD5，需要给酷狗签名用） */
export const md5 = (text) => {
  const bytes = new TextEncoder().encode(text);
  const bitLen = bytes.length * 8;
  const padded = new Uint8Array((((bytes.length + 9) + 63) >> 6) << 6);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(padded.length - 8, bitLen >>> 0, true);
  view.setUint32(padded.length - 4, Math.floor(bitLen / 4294967296), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  const shifts = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  const K = new Uint32Array(64);
  for (let i = 0; i < 64; i += 1) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) >>> 0;

  for (let offset = 0; offset < padded.length; offset += 64) {
    const M = new Uint32Array(16);
    for (let i = 0; i < 16; i += 1) M[i] = view.getUint32(offset + i * 4, true);
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;
    for (let i = 0; i < 64; i += 1) {
      let F;
      let g;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + K[i] + M[g]) >>> 0;
      A = D;
      D = C;
      C = B;
      const s = shifts[(i >> 4) * 4 + (i % 4)];
      B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }

  const out = new DataView(new ArrayBuffer(16));
  out.setUint32(0, a0, true);
  out.setUint32(4, b0, true);
  out.setUint32(8, c0, true);
  out.setUint32(12, d0, true);
  return Array.from(new Uint8Array(out.buffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
};

const parseCookiePairs = (raw) => {
  const text = String(raw || '').trim()
    .replace(/^cookie:\s*/i, '')
    .replace(/[\r\n]+/g, ' ');
  if (!text) return [];
  if (!text.includes('=')) return [];
  return text.split(';').map((part) => {
    const i = part.indexOf('=');
    if (i <= 0) return null;
    return [part.slice(0, i).trim(), part.slice(i + 1).trim()];
  }).filter(Boolean);
};

const decodeValue = (value) => {
  try { return decodeURIComponent(value.replace(/\+/g, '%2B')); } catch (e) { return value; }
};

export const normalizeKugouCookie = (raw) => {
  const pairs = parseCookiePairs(raw);
  const map = new Map();
  pairs.forEach(([name, value]) => {
    if (!name || !value || !ALLOW.has(name) || map.has(name)) return;
    map.set(name, name + '=' + value);
  });
  const kuGoo = map.get('KuGoo') || map.get('KugouMusic') || '';
  const inner = new Map();
  if (kuGoo) {
    const encoded = kuGoo.slice(kuGoo.indexOf('=') + 1);
    decodeValue(encoded).split('&').forEach((part) => {
      const i = part.indexOf('=');
      if (i <= 0) return;
      inner.set(part.slice(0, i), decodeValue(part.slice(i + 1)));
    });
  }
  const userIdRaw = String(
    inner.get('userid')
    || (map.get('userid') || '').slice('userid='.length)
    || ''
  ).replace(/\D/g, '');
  const token = String(
    inner.get('token')
    || (map.get('token') || '').slice('token='.length)
    || ''
  );
  const dfid = String(inner.get('dfid') || (map.get('kg_dfid') || '').slice('kg_dfid='.length) || '').trim();
  const device = String((map.get('kg_mid') || '').slice('kg_mid='.length) || dfid || '')
    .replace(/[^A-Za-z0-9-]/g, '')
    .slice(0, 64);
  const nickname = String(inner.get('nickname') || inner.get('NickName') || '');
  return {
    cookie: Array.from(map.values()).join('; '),
    userid: userIdRaw,
    token,
    dfid: dfid || '-',
    device: device || crypto.randomUUID().replace(/-/g, ''),
    nickname,
  };
};

const signed = (values, device) => {
  const params = {
    appid: '1014',
    srcappid: '2919',
    clientver: '20000',
    clienttime: String(Date.now()),
    mid: device,
    uuid: device,
    dfid: '-',
    ...values,
  };
  const material = WEB_SIGN_KEY
    + Object.keys(params).sort().map((key) => key + '=' + params[key]).join('')
    + WEB_SIGN_KEY;
  params.signature = md5(material).toUpperCase();
  return params;
};

const safeUrl = (value) => {
  try {
    const url = new URL(String(value).replace(/^http:/, 'https:'));
    if (url.protocol !== 'https:' || !url.hostname) return '';
    if (!/(^|\.)(kugou\.com|kglink\.cn)$/i.test(url.hostname)) return '';
    return url.toString();
  } catch (e) {
    return '';
  }
};

const pickUrls = (data) => {
  const out = [];
  for (const key of ['play_url', 'url', 'backup_url']) {
    const raw = data[key];
    if (!raw) continue;
    if (Array.isArray(raw)) out.push(...raw);
    else if (typeof raw === 'string') out.push(...raw.split(/,\s*(?=https?:\/\/)/));
  }
  return out.map(safeUrl).filter(Boolean);
};

export const kugouSearch = async (q) => {
  const url = 'https://msearchretry.kugou.com/api/v3/search/song?format=json&page=1&pagesize=30&showtype=1&keyword='
    + encodeURIComponent(q);
  const res = await fetch(url, { headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' } });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const root = await res.json();
  const list = (root.data && root.data.info) || [];
  return list.map((song) => {
    const hash = String(song.hash || song.FileHash || '').trim().toLowerCase();
    if (!/^[a-f0-9]{32}$/.test(hash)) return null;
    const unionCover = song.trans_param && song.trans_param.union_cover;
    return {
      source: 'kugou',
      id: hash,
      mediaId: '',
      albumId: String(song.album_id || ''),
      title: String(song.songname || ''),
      artist: String(song.singername || ''),
      artists: song.singername ? [{ name: String(song.singername), id: '' }] : [],
      album: String(song.album_name || ''),
      duration: (Number(song.duration) || 0) * 1000,
      fee: (Number(song.pay_type) > 0 || Number(song.privilege) > 0) ? 1 : 0,
      cover: unionCover ? String(unionCover).replace('{size}', '300').replace(/^http:/, 'https:') : '',
    };
  }).filter(Boolean);
};

export const kugouGuestInfo = async (hash) => {
  const url = 'https://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=' + encodeURIComponent(hash);
  const res = await fetch(url, { headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' } });
  if (!res.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data) return null;
  const urls = pickUrls(data);
  if (!urls.length) return null;
  return {
    url: urls[0],
    ms: (Number(data.timeLength) || 0) * 1000,
    cover: String(data.album_img || '').replace('{size}', '300').replace(/^http:/, 'https:'),
  };
};

export const kugouWebSongInfo = async (hash, albumId, durationMs, creds) => {
  if (!creds || !creds.userid || !creds.token) return null;
  const params = signed({
    hash,
    album_id: albumId || '',
    platid: '4',
    userid: creds.userid,
    token: creds.token,
    dfid: creds.dfid || '-',
  }, creds.device);
  const url = 'https://wwwapi.kugou.com/play/songinfo?' + new URLSearchParams(params).toString();
  const res = await fetch(url, {
    headers: {
      referer: REFERER,
      'user-agent': UA,
      accept: 'application/json',
      ...(creds.cookie ? { cookie: creds.cookie } : {}),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return null;
  const root = await res.json().catch(() => null);
  if (!root) return null;
  const data = root.data || root;
  if (Number(root.status) !== 1 && Number(data.status) !== 1) return null;
  const urls = pickUrls(data);
  if (!urls.length) return null;
  const ext = String(data.extName || data.extname || '').toLowerCase();
  if (ext && !['mp3', 'flac', 'ogg', 'vorbis', 'm4a'].includes(ext)) return null;
  const rawLen = Number(data.timelength) || (Number(data.timeLength) || 0) * 1000;
  return {
    url: urls[0],
    ms: rawLen,
    trial: rawLen > 0 && durationMs > 5000 && rawLen < durationMs - 5000,
  };
};

export const kugouLyric = async (hash, durationMs) => {
  const searchUrl = 'https://lyrics.kugou.com/search?ver=1&man=yes&client=pc&hash='
    + encodeURIComponent(hash) + '&duration=' + Math.max(0, Number(durationMs) || 0);
  const search = await fetch(searchUrl, { headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' } });
  if (!search.ok) return { lrc: '', tlyric: '' };
  const data = await search.json().catch(() => null);
  const candidates = data && Array.isArray(data.candidates) ? data.candidates : [];
  /* 同一 hash 可能返回多首候选，挑时长最接近当前曲目的那条，避免配错词 */
  const candidate = candidates
    .filter((item) => item && item.id && item.accesskey)
    .sort((a, b) => Math.abs((Number(a.duration) || 0) - (Number(durationMs) || 0))
      - Math.abs((Number(b.duration) || 0) - (Number(durationMs) || 0)))[0] || null;
  if (!candidate) return { lrc: '', tlyric: '', words: [] };

  // 优先取逐字 KRC；没有或解密失败再退回普通 LRC
  try {
    const krcUrl = 'https://lyrics.kugou.com/download?ver=1&client=pc&fmt=krc&charset=utf8&id='
      + encodeURIComponent(candidate.id) + '&accesskey=' + encodeURIComponent(candidate.accesskey);
    const krcRes = await fetch(krcUrl, { headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' } });
    if (krcRes.ok) {
      const krcBody = await krcRes.json().catch(() => null);
      if (krcBody && krcBody.content) {
        const krcText = await decryptKrc(krcBody.content);
        const words = parseKrc(krcText);
        if (words.length) return { lrc: wordLinesToLrc(words), tlyric: '', words };
      }
    }
  } catch (e) {
    /* 继续走 LRC 回退 */
  }

  const url = 'https://lyrics.kugou.com/download?ver=1&client=pc&fmt=lrc&charset=utf8&id='
    + encodeURIComponent(candidate.id) + '&accesskey=' + encodeURIComponent(candidate.accesskey);
  const res = await fetch(url, { headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' } });
  if (!res.ok) return { lrc: '', tlyric: '', words: [] };
  const body = await res.json().catch(() => null);
  const content = body && typeof body.content === 'string' ? body.content : '';
  if (!content) return { lrc: '', tlyric: '', words: [] };
  try {
    const bin = atob(content);
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    return { lrc: new TextDecoder().decode(bytes), tlyric: '', words: [] };
  } catch (e) {
    return { lrc: '', tlyric: '', words: [] };
  }
};

/* ---------- 扫码登录（与网页版相同的登录协议） ---------- */
const toHex = (bytes) => Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');

const randomDevice = () => toHex(crypto.getRandomValues(new Uint8Array(16)));

const cookieValue = (header, name) => {
  const m = new RegExp('(?:^|;\\s*)' + name + '=([^;]*)').exec(header || '');
  return m ? m[1] : '';
};

const loginCookies = (headers) => {
  const map = new Map();
  getSetCookies(headers).forEach((line) => {
    const m = /^\s*([^=;\s]+)=([^;]*)/.exec(line || '');
    if (!m || !m[2] || m[2].length > 2000 || !LOGIN_COOKIES.has(m[1])) return;
    map.set(m[1], m[1] + '=' + m[2]);
  });
  return Array.from(map.values()).join('; ');
};

export const kugouQrCreate = async () => {
  const device = randomDevice();
  const params = signed({
    clientver: '1000',
    type: '1',
    plat: '4',
    qrcode_txt: 'https://h5.kugou.com/apps/loginQRCode/html/index.html?appid=1014&',
  }, device);
  const res = await fetch('https://login-user.kugou.com/v2/qrcode?' + new URLSearchParams(params).toString(), {
    headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) return null;
  const root = await res.json().catch(() => null);
  const data = root && root.data;
  if (!data || !data.qrcode) return null;
  return { key: String(data.qrcode), image: String(data.qrcode_img || ''), device };
};

export const kugouQrPoll = async (key, device) => {
  const params = signed({ clientver: '1000', plat: '4', qrcode: key }, device);
  const res = await fetch('https://login-user.kugou.com/v2/get_userinfo_qrcode?' + new URLSearchParams(params).toString(), {
    headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) return null;
  const root = await res.json().catch(() => null);
  if (!root) return null;
  const data = root.data || root;
  const info = data.userinfo || data.user_info || {};
  return {
    status: Number(data.status) || 0,
    userid: String(info.userid || data.userid || ''),
    token: String(info.token || data.token || ''),
    nickname: String(info.nickname || data.nickname || ''),
    avatar: String(info.pic || info.picurl || data.pic || ''),
  };
};

/* 扫码拿到的 token 是一次性的，需要换成网页登录态 */
const encryptToken = async (token, key, now) => {
  const digest = md5(key);
  const enc = new TextEncoder();
  const cryptoKey = await crypto.subtle.importKey(
    'raw', enc.encode(digest), { name: 'AES-CBC' }, false, ['encrypt']
  );
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-CBC', iv: enc.encode(digest.slice(-16)) },
    cryptoKey,
    enc.encode(JSON.stringify({ token }))
  );
  const encrypted = toHex(new Uint8Array(cipher));
  const meta = enc.encode(JSON.stringify({ clienttime_ms: now, key }));
  const block = new Uint8Array(128);
  block.set(meta.subarray(0, 128));
  let message = 0n;
  for (let i = 0; i < block.length; i += 1) message = (message << 8n) | BigInt(block[i]);
  const modulus = BigInt('0x' + LOGIN_MODULUS);
  let result = 1n;
  let base = message % modulus;
  let exp = 65537n;
  while (exp > 0n) {
    if (exp & 1n) result = (result * base) % modulus;
    base = (base * base) % modulus;
    exp >>= 1n;
  }
  let pk = result.toString(16);
  if (pk.length % 4) pk = pk.padStart(Math.ceil(pk.length / 4) * 4, '0');
  return { pk, params: encrypted };
};

export const kugouTokenLogin = async ({ userid, token, device, cookie }) => {
  if (!userid || !token || !device) return null;
  const now = Date.now();
  const alphabet = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let key = '';
  for (let i = 0; i < 16; i += 1) key += alphabet[Math.floor(Math.random() * alphabet.length)];
  const encrypted = await encryptToken(token, key, now);
  const params = signed({
    clientver: '20000',
    clienttime: String(Math.floor(now / 1000)),
    dev: 'web',
    userid,
    plat: '4',
    clienttime_ms: String(now),
    pk: encrypted.pk,
    params: encrypted.params,
  }, device);
  const res = await fetch('https://loginservice.kugou.com/v1/login_by_token_get?' + new URLSearchParams(params).toString(), {
    method: 'POST',
    headers: {
      referer: REFERER,
      'user-agent': UA,
      accept: 'application/json',
      'content-type': 'application/x-www-form-urlencoded',
      ...(cookie ? { cookie } : {}),
    },
    body: '',
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) return null;
  const root = await res.json().catch(() => null);
  if (!root || Number(root.status) !== 1) return null;
  const data = root.data && typeof root.data === 'object' ? root.data : {};
  const jar = loginCookies(res.headers);
  const merged = [cookie || '', jar].filter(Boolean).join('; ');
  return {
    cookie: merged,
    userid: cookieValue(merged, 'KugooID') || String(data.userid || userid),
    token: cookieValue(merged, 't') || String(data.token || ''),
    dfid: cookieValue(merged, 'kg_dfid') || '-',
    device,
    nickname: String(data.nickname || data.nickName || data.nick || ''),
    avatar: String(data.pic || data.picurl || data.avatar || ''),
  };
};

/* ---------- 我的音乐库（云歌单） ---------- */

const webSignature = (params, body) => {
  const material = WEB_SIGN_KEY
    + Object.keys(params).sort().map((key) => key + '=' + params[key]).join('')
    + (body || '')
    + WEB_SIGN_KEY;
  return md5(material);
};

const kugouCloudRequest = async (path, values, body, creds) => {
  const device = String((creds && creds.device) || '').replace(/[^A-Za-z0-9-]/g, '');
  const mid = cookieValue(creds && creds.cookie, 'kg_mid') || device;
  if (!mid) throw new Error('no_device');
  const now = String(Date.now());
  const params = {
    appid: '1014',
    srcappid: '2919',
    clientver: '20000',
    clienttime: now,
    mid,
    uuid: now,
    dfid: (creds && creds.dfid) || '-',
    userid: String(creds.userid),
    token: String(creds.token),
    ...values,
  };
  const text = JSON.stringify(body || {});
  params.signature = webSignature(params, text);
  const url = 'https://gateway.kugou.com' + path + '?' + new URLSearchParams(params).toString();
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      referer: REFERER,
      'user-agent': UA,
      accept: 'application/json',
      'content-type': 'application/json',
      cookie: creds.cookie || '',
      mid,
      clienttime: now,
      'x-router': 'cloudlist.service.kugou.com',
    },
    body: text,
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const root = await res.json().catch(() => null);
  if (!root || Number(root.status) !== 1) {
    throw new Error('kugou_' + (root && (root.error_code || root.err_code) || 'failed'));
  }
  return root.data && typeof root.data === 'object' ? root.data : {};
};

const kugouAuthors = (row) => (
  Array.isArray(row.authors)
    ? row.authors.map((item) => item && (item.author_name || item.name)).filter(Boolean)
    : []
);

const kugouImage = (value) => fixImage(value);
export { kugouImage };

export const kugouLibrary = async (creds) => {
  if (!creds || !creds.userid || !creds.token) return { playlists: [], albums: [] };
  const rows = [];
  let total = 0;
  for (let page = 1; page <= 20; page += 1) {
    const data = await kugouCloudRequest('/v7/get_all_list', { plat: '1' }, {
      userid: Number(creds.userid),
      token: creds.token,
      total_ver: 0,
      type: 2,
      page,
      pagesize: 50,
    }, creds);
    const list = Array.isArray(data.info) ? data.info : [];
    list.forEach((row) => { if (row && typeof row === 'object') rows.push(row); });
    total = (Number(data.list_count) || 0) + (Number(data.collect_count) || 0);
    if (!list.length || (total > 0 && rows.length >= total) || (total <= 0 && list.length < 50)) break;
  }

  const playlists = [];
  const albums = [];
  const seen = new Set();
  rows.forEach((row) => {
    if (Number(row.is_del) === 1) return;
    const listid = Number(row.listid) || 0;
    if (listid <= 0) return;
    const title = String(row.name || '').trim();
    if (!title) return;
    const artists = kugouAuthors(row);
    const owned = Number(row.type) === 0;
    const liked = Number(row.is_def) === 2;
    const isAlbum = !owned && artists.length > 0;
    const id = (isAlbum ? 'kualbum:' : 'list:') + listid;
    if (seen.has(id)) return;
    seen.add(id);
    const cover = kugouImage(row.pic);
    const count = Number(row.count) || 0;
    if (isAlbum) {
      albums.push({ id, title, cover, artist: artists.join(' / '), size: count });
      return;
    }
    playlists.push({
      id,
      title,
      cover,
      trackCount: count,
      specialType: liked ? 5 : 0,
      subscribed: !owned,
      creator: '',
    });
  });
  playlists.sort((a, b) => (b.specialType === 5 ? 1 : 0) - (a.specialType === 5 ? 1 : 0)
    || (a.subscribed ? 1 : 0) - (b.subscribed ? 1 : 0));

  return { playlists, albums };
};

const kugouTrack = (row, fallbackCover = '', fallbackAlbum = '') => {
  if (!row || typeof row !== 'object') return null;
  const hash = String(row.hash || row.Hash || row.filehash || row.FileHash || '').trim().toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(hash)) return null;
  const filename = String(row.filename || row.fileName || '');
  let title = String(row.songname || row.SongName || row.audio_name || '').trim();
  if (!title && filename.includes(' - ')) title = filename.split(' - ').slice(1).join(' - ');
  const authors = kugouAuthors(row);
  let artist = authors.join(' / ');
  if (!artist) artist = String(row.singername || '').trim();
  if (!artist && filename.includes(' - ')) artist = filename.split(' - ')[0];
  const unionCover = row.trans_param && row.trans_param.union_cover;
  const cover = kugouImage(row.imgurl || row.album_sizable_cover || row.sizable_cover || unionCover || fallbackCover);
  const micro = Number(row.timelen || row.timeLen) || 0;
  return {
    source: 'kugou',
    id: hash,
    mediaId: '',
    albumId: String(row.album_id || row.albumId || ''),
    title,
    artist,
    artists: authors.length
      ? authors.map((name) => ({ name: String(name), id: '' }))
      : (artist ? [{ name: String(artist), id: '' }] : []),
    album: String(row.album_name || row.albumName || fallbackAlbum || ''),
    duration: micro > 0 ? micro : (Number(row.duration) || 0) * 1000,
    fee: Number(row.pay_type) > 0 || Number(row.privilege) > 0 ? 1 : 0,
    cover,
  };
};

export { kugouTrack };

export const kugouCloudTracks = async (creds, listid, limit = 200, fallbackCover = '') => {
  if (!creds || !creds.userid || !creds.token) throw new Error('login_required');
  if (!/^\d{1,20}$/.test(String(listid || ''))) throw new Error('bad_id');
  const songs = [];
  const seen = new Set();
  for (let page = 1; page <= 20 && songs.length < limit; page += 1) {
    const data = await kugouCloudRequest('/v4/get_list_all_file', { plat: '1' }, {
      userid: Number(creds.userid),
      token: creds.token,
      listid: Number(listid),
      area_code: 1,
      show_relate_goods: 0,
      allplatform: 1,
      show_cover: 1,
      type: 0,
      page,
      pagesize: 50,
    }, creds);
    const list = Array.isArray(data.info) ? data.info : [];
    list.forEach((row) => {
      const track = kugouTrack(row, fallbackCover);
      if (track && !seen.has(track.id)) {
        seen.add(track.id);
        songs.push(track);
      }
    });
    const total = Number(data.count) || 0;
    if (!list.length || list.length < 50 || (total > 0 && songs.length >= total)) break;
  }
  return songs.slice(0, limit);
};

/* ---------- 发现：排行榜 ---------- */
const fixImage = (value) => {
  const url = String(value || '').replace('{size}', '300').replace(/^http:/, 'https:');
  return /^https:\/\//.test(url) ? url : '';
};

export const kugouRankCharts = async (limit = 8) => {
  const res = await fetch('https://m.kugou.com/rank/list&json=true', {
    headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const root = await res.json().catch(() => null);
  const list = (root && root.rank && root.rank.list) || [];
  return list.slice(0, limit).map((item) => ({
    id: String(item.rankid || item.id || ''),
    title: String(item.rankname || ''),
    subtitle: String(item.update_frequency || ''),
    cover: fixImage(item.album_img_9 || item.base_img || item.img_9 || ''),
  })).filter((item) => item.id && item.title);
};

export const kugouRankSongs = async (rankid, limit = 100) => {
  if (!/^\d{1,12}$/.test(String(rankid || ''))) return [];
  const res = await fetch('https://m.kugou.com/rank/info/?rankid=' + encodeURIComponent(rankid) + '&page=1&json=true', {
    headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(9000),
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const root = await res.json().catch(() => null);
  const list = (root && root.songs && root.songs.list) || [];
  return list.slice(0, limit).map((song) => {
    const hash = String(song.hash || '').toLowerCase();
    if (!/^[a-f0-9]{32}$/.test(hash)) return null;
    const authors = Array.isArray(song.authors) ? song.authors.map((a) => a && a.author_name).filter(Boolean) : [];
    return {
      source: 'kugou',
      id: hash,
      mediaId: '',
      albumId: String(song.album_id || ''),
      title: String(song.songname || ''),
      artist: authors.join(' / ') || String(song.singername || ''),
      artists: authors.length
        ? authors.map((name) => ({ name: String(name), id: '' }))
        : (song.singername ? [{ name: String(song.singername), id: '' }] : []),
      album: String(song.album_name || ''),
      duration: (Number(song.duration) || 0) * 1000,
      fee: Number(song.pay_type) > 0 || Number(song.privilege) > 0 ? 1 : 0,
      cover: '',
    };
  }).filter(Boolean);
};
