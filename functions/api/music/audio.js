/* ============================================================
   音乐站 · 音频源解析
   优先用登录态 Cookie 走网易云官方 weapi（会员账号可拿完整版），
   失败再回退到公开解析器。音频流仍由浏览器直接向 CDN 取。
   ============================================================ */
import { readSession, mergeCookieHeaders, SESSION_COOKIES } from './_lib/session.js';
import { weapiFetch } from './_lib/weapi.js';
import { normalizeQqCookie, qqSongUrl } from './_lib/qq.js';
import { normalizeKugouCookie, kugouWebSongInfo, kugouGuestInfo } from './_lib/kugou.js';
import { allowRequest, rateLimited } from './_lib/ratelimit.js';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  },
});

const isCdn = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && /(^|\.)music\.126\.net$/i.test(url.hostname);
  } catch (e) {
    return false;
  }
};

const RESOLVERS = [
  (id) => 'https://api.injahow.cn/meting/?type=url&id=' + id,
  (id) => 'https://api.qijieya.cn/meting/?type=url&id=' + id,
];

const TTL = 4 * 60 * 1000;
const MISS_TTL = 60 * 1000;
const MAX_CACHE = 400;
const sourceCache = new Map();

const cacheSet = (key, value) => {
  if (!key) return;
  sourceCache.delete(key);
  sourceCache.set(key, value);
  while (sourceCache.size > MAX_CACHE) {
    const oldest = sourceCache.keys().next().value;
    sourceCache.delete(oldest);
  }
};

/* 官方接口：有登录 Cookie 时网易云会按账号会员状态返回完整地址或试听片段 */
const LEVELS = [
  ['exhigh', 'mp3'],
  ['higher', 'mp3'],
  ['standard', 'mp3'],
];

const csrfOf = (cookie) => {
  const m = /(?:^|;\s*)__csrf=([^;]+)/.exec(cookie || '');
  return m ? m[1] : '';
};

const resolveOfficial = async (id, cookie) => {
  const csrf = csrfOf(cookie);
  let trial = '';
  for (const [level, encodeType] of LEVELS) {
    try {
      const body = { ids: '[' + id + ']', level, encodeType };
      if (csrf) body.csrf_token = csrf;
      const { data } = await weapiFetch(
        'https://music.163.com/weapi/song/enhance/player/url/v1',
        body,
        { cookie: cookie || undefined, timeout: 7000 }
      );
      const row = data && Array.isArray(data.data) ? data.data[0] : null;
      if (!row || !row.url) continue;
      const url = String(row.url).replace(/^http:/, 'https:');
      if (!isCdn(url)) continue;
      if (!row.freeTrialInfo) return { url, trial: false };
      if (!trial) trial = url;
    } catch (e) {
      /* 换下一个音质 */
    }
  }
  return trial ? { url: trial, trial: true } : null;
};

const resolveOuter = async (id) => {
  try {
    const res = await fetch('https://music.163.com/song/media/outer/url?id=' + encodeURIComponent(id) + '.mp3', {
      headers: { 'user-agent': UA, referer: 'https://music.163.com/' },
      redirect: 'manual',
      signal: AbortSignal.timeout(6000),
    });
    const location = res.headers.get('location') || '';
    const url = String(location).replace(/^http:/, 'https:');
    if (res.status >= 300 && res.status < 400 && isCdn(url)) return url;
  } catch (e) {
    /* 下一层兜底 */
  }
  return '';
};

const resolvePublic = async (id) => {
  for (const build of RESOLVERS) {
    try {
      const res = await fetch(build(id), {
        headers: { 'user-agent': UA, accept: 'application/json, text/plain, */*' },
        redirect: 'manual',
        signal: AbortSignal.timeout(9000),
      });

      let url = '';
      if (res.status >= 300 && res.status < 400) {
        url = res.headers.get('location') || '';
      } else if (res.ok) {
        const data = await res.json().catch(() => null);
        url = (data && (data.url || (data.data && data.data.url))) || '';
      }

      url = String(url).replace(/^http:/, 'https:');
      if (isCdn(url)) return url;
    } catch (e) {
      /* 换下一个解析器 */
    }
  }
  return '';
};

const resolveSource = async (id, cookie, cacheKey) => {
  if (cacheKey) {
    const hit = sourceCache.get(cacheKey);
    if (hit && hit.exp > Date.now()) return hit.miss ? null : hit;
  }

  let out = await resolveOfficial(id, cookie);
  if (!out) {
    const url = await resolveOuter(id);
    if (url) out = { url, trial: false };
  }
  if (!out) {
    const url = await resolvePublic(id);
    if (url) out = { url, trial: false };
  }

  if (!out) {
    if (cacheKey) cacheSet(cacheKey, { miss: true, exp: Date.now() + MISS_TTL });
    return null;
  }
  if (cacheKey) cacheSet(cacheKey, { ...out, exp: Date.now() + TTL });
  return out;
};

export async function onRequestGet({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'audio', limit: 60, windowMs: 60000 }))) {
    return rateLimited(15);
  }
  const params = new URL(request.url).searchParams;
  const source = (params.get('source') || 'netease').toLowerCase();
  const id = (params.get('id') || '').trim();
  if (!id) return json({ error: 'bad_id' }, 400);

  if (source === 'kugou') {
    if (!/^[a-f0-9]{32}$/i.test(id)) return json({ error: 'bad_id' }, 400);
    const session = await readSession(request, env, SESSION_COOKIES.kugou);
    const creds = session
      ? {
        cookie: session.cookie,
        userid: session.userid || '',
        token: session.token || '',
        dfid: session.dfid || '-',
        device: session.device || '',
      }
      : null;
    const duration = Number(params.get('duration')) || 0;
    const albumId = (params.get('album') || '').trim();
    const cacheKey = creds && creds.userid ? 'kg:' + id + ':u' + creds.userid : 'kg:' + id + ':anon';
    const hit = sourceCache.get(cacheKey);
    if (hit && hit.exp > Date.now()) {
      if (hit.miss) return json({ error: 'unavailable' }, 404);
      return new Response(null, {
        status: 302,
        headers: {
          location: hit.url,
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'x-music-trial': hit.trial ? '1' : '0',
        },
      });
    }
    let out = null;
    if (creds && creds.userid && creds.token) {
      out = await kugouWebSongInfo(id, albumId, duration, creds);
    }
    if (!out) {
      const guest = await kugouGuestInfo(id);
      if (guest) {
        out = {
          url: guest.url,
          trial: duration > 5000 && guest.ms > 0 && guest.ms < duration - 5000,
        };
      }
    }
    if (!out) {
      cacheSet(cacheKey, { miss: true, exp: Date.now() + MISS_TTL });
      return json({ error: 'unavailable' }, 404);
    }
    cacheSet(cacheKey, { ...out, exp: Date.now() + TTL });
    return new Response(null, {
      status: 302,
      headers: {
        location: out.url,
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        'x-music-trial': out.trial ? '1' : '0',
      },
    });
  }

  if (source === 'qq') {
    if (!/^[A-Za-z0-9]{1,64}$/.test(id)) return json({ error: 'bad_id' }, 400);
    const session = await readSession(request, env, SESSION_COOKIES.qq);
    const creds = session
      ? {
        cookie: session.cookie,
        key: session.key || '',
        uin: session.uin || '',
        loginType: session.loginType,
      }
      : null;
    if (creds && (!creds.key || !creds.uin)) {
      const normalized = normalizeQqCookie(session.cookie);
      creds.key = normalized.key;
      creds.uin = normalized.uin;
      creds.loginType = normalized.loginType;
    }
    const cacheKey = creds && creds.uin ? 'qq:' + id + ':u' + creds.uin : 'qq:' + id + ':anon';
    const hit = sourceCache.get(cacheKey);
    if (hit && hit.exp > Date.now()) {
      if (hit.miss) return json({ error: 'unavailable' }, 404);
      return new Response(null, {
        status: 302,
        headers: {
          location: hit.url,
          'cache-control': 'no-store',
          'x-content-type-options': 'nosniff',
          'x-music-trial': '0',
        },
      });
    }
    const media = (params.get('media') || '').trim();
    const url = await qqSongUrl(id, media, creds);
    if (!url) {
      cacheSet(cacheKey, { miss: true, exp: Date.now() + MISS_TTL });
      return json({ error: 'unavailable' }, 404);
    }
    cacheSet(cacheKey, { url, exp: Date.now() + TTL });
    return new Response(null, {
      status: 302,
      headers: {
        location: url,
        'cache-control': 'no-store',
        'x-content-type-options': 'nosniff',
        'x-music-trial': '0',
      },
    });
  }

  if (!/^\d{3,20}$/.test(id)) return json({ error: 'bad_id' }, 400);

  const session = await readSession(request, env);
  const cookie = session
    ? mergeCookieHeaders(session.cookie, 'os=pc; appver=2.10.13')
    : '';
  const userId = session && session.user && session.user.userId
    ? String(session.user.userId)
    : '';
  // 登录用户按 userId 隔离缓存，避免把会员地址发给别人；匿名用户单独一份
  const cacheKey = session ? (userId ? id + ':u' + userId : '') : id + ':anon';

  const sourceInfo = await resolveSource(id, cookie, cacheKey);
  if (!sourceInfo) return json({ error: 'unavailable' }, 404);

  return new Response(null, {
    status: 302,
    headers: {
      location: sourceInfo.url,
      'cache-control': 'no-store',
      'x-content-type-options': 'nosniff',
      'x-music-trial': sourceInfo.trial ? '1' : '0',
    },
  });
}
