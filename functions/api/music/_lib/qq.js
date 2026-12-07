/* ============================================================
   QQ 音乐公开接口封装
   搜索 / 歌词匿名可用；会员曲目需要登录后的 qqmusic_key。
   ============================================================ */
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';
const REFERER = 'https://y.qq.com/';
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
    return {
      source: 'qq',
      id: mid,
      mediaId: media,
      title: String(song.songname || song.title || song.name || ''),
      artist: singers.join(' / '),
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
  const res = await fetch(url, {
    headers: { referer: REFERER, 'user-agent': UA, accept: 'application/json' },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) return { lrc: '', tlyric: '' };
  const data = await res.json().catch(() => null);
  if (!data) return { lrc: '', tlyric: '' };
  return {
    lrc: typeof data.lyric === 'string' ? data.lyric : '',
    tlyric: typeof data.trans === 'string' ? data.trans : '',
  };
};
