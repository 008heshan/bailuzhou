/* 只缓存公开的 HTML 外壳，数据仍由页面脚本拉取。
   接入 Functions 后 _headers/_redirects 不生效，所以这里手动承接关键规则。 */
const REDIRECTS = new Map([
  ['/blog', '/main/community/'],
  ['/blog/', '/main/community/'],
  ['/creator', '/creator/'],
]);

/* 主站搬到 /main/ 后，旧地址用 301 接住，别让外面的链接和收藏失效。 */
const MAIN_SECTIONS = [
  'about', 'history', 'members', 'works', 'events', 'community',
  'join', 'machines', 'islander', 'account', 'notifications',
  'privacy', 'p', 'a', 'work', 'blog',
];

function legacyMain(pathname) {
  if (pathname === '/' || pathname === '/index.html') return '/main/';
  if (pathname === '/main') return '/main/';
  for (const section of MAIN_SECTIONS) {
    if (pathname === '/' + section || pathname.startsWith('/' + section + '/')) {
      return '/main' + pathname + (pathname.endsWith('/') || pathname.endsWith('.html') ? '' : '/');
    }
  }
  return '';
}

const CSP = [
  "default-src 'self'",
  "script-src 'self' 'sha256-DamCoPgB/VkDCPsu0R6X4sJsz1c66vGlUGBXLu04Yxg=' 'sha256-Efc85ws8vgDEjD6L4/QRXsk8cmFY+XjB8aPYdGu3NNQ=' 'sha256-zqzc2iNQc75LSN0gIcbbKCM+74R1x4bKjKb8pf9XhSc=' 'sha256-1s6Bfc4x/DJ4jlvR8f+nm6c9H5X2MfmTEP6D48uh094=' 'sha256-tFGb0Gw5CZYiC3Pa8OPZCHFltcNAJpqij1DDQauQLaE=' 'sha256-ZgXOsdkJOU6q0lOQUtboxRw3Oy3L8B5pCLzDGUCe2fM=' 'sha256-EseJjlC/RLxTUfkYi8pu46OJdMFBiL4vV2lKsfg9sfg='",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "media-src 'self' https:",
  "worker-src 'self'",
  "connect-src 'self' https://uunkxpdefnwvdhtfngvt.supabase.co https://api.mcsrvstat.us",
  "font-src 'self' data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  'upgrade-insecure-requests',
].join('; ');

const SECURITY = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'x-frame-options': 'SAMEORIGIN',
  'permissions-policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  'content-security-policy': CSP,
};

function isHtml(request, url) {
  if (url.pathname.endsWith('/') || url.pathname.endsWith('.html')) return true;
  return (request.headers.get('accept') || '').includes('text/html');
}

async function getCache() {
  try {
    if (caches.default) return caches.default;
  } catch (e) { /* ignore */ }
  try {
    return await caches.open('bz-html-v1');
  } catch (e) {
    return null;
  }
}

function rebuild(res, headers, tag) {
  headers.set('x-bz-html-cache', tag);
  return new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers,
  });
}

/* 可选：开启 Cloudflare Access 后，/admin 的 HTML 只放行带合法 JWT 的请求。
   需要环境变量：CF_ACCESS_ENFORCE=1、CF_ACCESS_TEAM_DOMAIN、CF_ACCESS_AUD。 */
const accessKeys = new Map();

const b64u = (value) => {
  const text = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(text.padEnd(Math.ceil(text.length / 4) * 4, '='));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
};

const loadAccessKeys = async (team) => {
  const cached = accessKeys.get(team);
  if (cached && cached.exp > Date.now()) return cached.keys;
  const res = await fetch('https://' + team + '.cloudflareaccess.com/cdn-cgi/access/certs', {
    cf: { cacheTtl: 3600 },
  });
  if (!res.ok) throw new Error('access_certs');
  const data = await res.json();
  const keys = Array.isArray(data && data.keys) ? data.keys : [];
  accessKeys.set(team, { keys, exp: Date.now() + 60 * 60 * 1000 });
  return keys;
};

/* 团队域名允许填 myteam 或 myteam.cloudflareaccess.com，都归一成 myteam */
const accessTeam = (value) => String(value || '')
  .trim()
  .replace(/^https?:\/\//, '')
  .replace(/\/.*$/, '')
  .replace(/\.cloudflareaccess\.com$/i, '');

const verifyAccess = async (request, env) => {
  if (!env || env.CF_ACCESS_ENFORCE !== '1') return true;
  const team = accessTeam(env.CF_ACCESS_TEAM_DOMAIN);
  const aud = String(env.CF_ACCESS_AUD || '').trim();
  if (!team || !aud) return false;
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) return false;
  try {
    const [headerPart, payloadPart, sigPart] = token.split('.');
    const header = JSON.parse(new TextDecoder().decode(b64u(headerPart)));
    const payload = JSON.parse(new TextDecoder().decode(b64u(payloadPart)));
    if (!payload || !payload.exp || payload.exp * 1000 < Date.now()) return false;
    const audList = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
    if (!audList.includes(aud)) return false;
    const keys = await loadAccessKeys(team);
    const jwk = keys.find((key) => key && key.kid === header.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey(
      'jwk',
      { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: 'RS256', ext: true },
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    return await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      key,
      b64u(sigPart),
      new TextEncoder().encode(headerPart + '.' + payloadPart)
    );
  } catch (e) {
    return false;
  }
};

export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  const redirect = REDIRECTS.get(url.pathname);

  if (redirect && (request.method === 'GET' || request.method === 'HEAD')) {
    return Response.redirect(url.origin + redirect, 301);
  }

  const legacy = legacyMain(url.pathname);
  if (legacy && (request.method === 'GET' || request.method === 'HEAD')) {
    return Response.redirect(url.origin + legacy + url.search, 301);
  }

  if ((request.method !== 'GET' && request.method !== 'HEAD') || !isHtml(request, url)) {
    return next();
  }

  const isAdmin = url.pathname === '/admin' || url.pathname.startsWith('/admin/');
  if (isAdmin && !(await verifyAccess(request, context.env))) {
    return new Response('Forbidden', {
      status: 403,
      headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
  const isPrivate = isAdmin
    || url.pathname === '/main/account' || url.pathname.startsWith('/main/account/')
    || url.pathname === '/main/notifications' || url.pathname.startsWith('/main/notifications/');
  const cache = isPrivate ? null : await getCache();
  const version = (context.env && context.env.CF_PAGES_COMMIT_SHA) || 'dev';
  const key = new Request(url.origin + url.pathname + url.search
    + (url.search ? '&' : '?') + '__bz=' + version, { method: 'GET' });

  if (cache) {
    const hit = await cache.match(key);
    if (hit) {
      return rebuild(hit, new Headers(hit.headers), 'HIT');
    }
  }

  const res = await next();
  const headers = new Headers(res.headers);
  Object.keys(SECURITY).forEach((k) => headers.set(k, SECURITY[k]));
  if (url.protocol === 'https:') {
    headers.set('strict-transport-security', 'max-age=31536000; includeSubDomains; preload');
  }
  if (isAdmin) headers.set('x-robots-tag', 'noindex, nofollow');

  const type = headers.get('content-type') || '';
  if (!isPrivate && request.method === 'GET' && res.status === 200 && type.includes('text/html') && !headers.has('set-cookie')) {
    headers.set('cache-control', 'public, max-age=0, s-maxage=300');
    const out = rebuild(res, headers, 'MISS');
    if (cache) context.waitUntil(cache.put(key, out.clone()));
    return out;
  }

  if (isPrivate) headers.set('cache-control', 'private, no-store');
  if (res.status >= 400) headers.set('cache-control', 'no-store');
  return rebuild(res, headers, 'BYPASS');
}
