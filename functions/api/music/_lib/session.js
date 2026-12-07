/* ============================================================
   音乐站 · 后端会话
   平台凭证只在这里读写：前端拿不到，也不落 localStorage。
   生产环境建议在 Cloudflare Pages 设置 MUSIC_SESSION_SECRET；
   没设置时用内置密钥兜底，cookie 仍是 HttpOnly + Secure。
   ============================================================ */

const COOKIE_NAME = 'bz_music_session';
const MAX_AGE = 60 * 60 * 24 * 7;
const FALLBACK_SECRET = 'bailuzhou::midnight-vinyl::session::v1::9f4c2d7a6e1b';

const textEnc = new TextEncoder();
const textDec = new TextDecoder();

let keyCache = null;

const toB64Url = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 1) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const fromB64Url = (str) => {
  const pad = str.length % 4 === 0 ? '' : '='.repeat(4 - (str.length % 4));
  const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
};

const getKey = async (env) => {
  const secret = (env && env.MUSIC_SESSION_SECRET) || FALLBACK_SECRET;
  if (keyCache && keyCache.secret === secret) return keyCache.key;
  const digest = await crypto.subtle.digest('SHA-256', textEnc.encode(secret));
  const key = await crypto.subtle.importKey('raw', digest, 'AES-GCM', false, ['encrypt', 'decrypt']);
  keyCache = { secret, key };
  return key;
};

export const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    ...headers,
  },
});

export const seal = async (payload, env) => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    await getKey(env),
    textEnc.encode(JSON.stringify(payload))
  );
  return toB64Url(iv) + '.' + toB64Url(new Uint8Array(cipher));
};

export const open = async (token, env) => {
  if (!token || token.indexOf('.') < 0) return null;
  const dot = token.indexOf('.');
  try {
    const iv = fromB64Url(token.slice(0, dot));
    const cipher = fromB64Url(token.slice(dot + 1));
    const plain = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv },
      await getKey(env),
      cipher
    );
    return JSON.parse(textDec.decode(plain));
  } catch (e) {
    return null;
  }
};

const parseCookies = (request) => {
  const raw = request.headers.get('cookie') || '';
  const out = {};
  raw.split(';').forEach((part) => {
    const i = part.indexOf('=');
    if (i < 0) return;
    const name = part.slice(0, i).trim();
    if (!name) return;
    let value = part.slice(i + 1).trim();
    try { value = decodeURIComponent(value); } catch (e) { /* keep raw */ }
    out[name] = value;
  });
  return out;
};

export const readSession = async (request, env) => {
  const token = parseCookies(request)[COOKIE_NAME];
  if (!token) return null;
  const data = await open(token, env);
  if (!data || typeof data.cookie !== 'string' || !data.cookie) return null;
  if (!data.exp || data.exp < Date.now()) return null;
  return data;
};

export const sessionCookie = (token, maxAge = MAX_AGE) => (
  COOKIE_NAME + '=' + token + '; Path=/api/music; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge
);

export const clearSessionCookie = () => (
  COOKIE_NAME + '=; Path=/api/music; HttpOnly; Secure; SameSite=Lax; Max-Age=0'
);

/* ---------- 网易云上游 ---------- */
export const NETEASE_HEADERS = {
  'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
  referer: 'https://music.163.com/',
  accept: 'application/json, text/plain, */*',
};

export const neteaseFetch = (url, { cookie, timeout, ...init } = {}) => {
  const headers = { ...NETEASE_HEADERS, ...(init.headers || {}) };
  if (cookie) headers.cookie = cookie;
  return fetch(url, {
    ...init,
    headers,
    signal: AbortSignal.timeout(timeout || 9000),
  });
};

export const getSetCookies = (headers) => {
  if (typeof headers.getSetCookie === 'function') return headers.getSetCookie();
  const raw = headers.get('set-cookie') || '';
  return raw.split(/,(?=\s*[A-Za-z0-9_]+=)/).map((s) => s.trim()).filter(Boolean);
};

const COOKIE_ALLOW = new Set([
  'MUSIC_U', 'MUSIC_A', 'MUSIC_R_U', '__csrf', 'NMTID', '__remember_me',
  '_ntes_nuid', 'WEVNSM', 'WNMCID', 'os', 'appver', 'channel',
]);

export const pickCookieHeader = (setCookies) => {
  const map = new Map();
  (setCookies || []).forEach((line) => {
    const m = /^\s*([^=;\s]+)=([^;]*)/.exec(line || '');
    if (!m) return;
    if (!COOKIE_ALLOW.has(m[1])) return;
    if (!m[2]) return;
    map.set(m[1], m[1] + '=' + m[2]);
  });
  return Array.from(map.values()).join('; ');
};

/* 二维码流程需要一个临时 cookie 罐：
   unikey 返回的 NMTID / __csrf 要带到后续轮询，803 才稳定给 MUSIC_U。
   罐子本身加密后放在 HttpOnly cookie 里，前端看不到。 */
export const buildCookieJar = (setCookies) => {
  const map = new Map();
  (setCookies || []).forEach((line) => {
    const m = /^([^=;\s]+)=([^;]*)/.exec(line || '');
    if (!m || !m[2] || m[2].length > 2000) return;
    map.set(m[1], m[1] + '=' + m[2]);
  });
  return Array.from(map.values()).join('; ');
};

export const mergeCookieHeaders = (...headers) => {
  const map = new Map();
  headers.forEach((header) => {
    (header || '').split(';').forEach((part) => {
      const i = part.indexOf('=');
      if (i <= 0) return;
      const name = part.slice(0, i).trim();
      const value = part.slice(i + 1).trim();
      if (name && value) map.set(name, name + '=' + value);
    });
  });
  return Array.from(map.values()).join('; ');
};

export const qrSessionCookie = (token, maxAge = 300) => (
  'bz_qr_session=' + token + '; Path=/api/music; HttpOnly; Secure; SameSite=Lax; Max-Age=' + maxAge
);

export const readQrSession = async (request, env) => {
  const token = parseCookies(request).bz_qr_session;
  if (!token) return null;
  const data = await open(token, env);
  if (!data || typeof data.cookie !== 'string' || !data.cookie) return null;
  if (!data.exp || data.exp < Date.now()) return null;
  return data;
};

export const fetchNeteaseAccount = async (cookie, timeout = 5000) => {
  try {
    const res = await neteaseFetch('https://music.163.com/api/nuser/account/get', { cookie, timeout });
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || data.code !== 200 || !data.profile) return null;
    return data;
  } catch (e) {
    return null;
  }
};

export const publicUser = (account) => {
  const profile = (account && account.profile) || {};
  const acc = (account && account.account) || {};
  const avatar = String(profile.avatarUrl || '').replace(/^http:/, 'https:');
  return {
    nickname: profile.nickname || acc.userName || '网易云用户',
    avatar,
    vipType: Number(profile.vipType) || 0,
    userId: profile.userId || acc.id || 0,
  };
};
