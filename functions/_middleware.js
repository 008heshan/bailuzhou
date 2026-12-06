/* 只缓存公开的 HTML 外壳，数据仍由页面脚本拉取。
   接入 Functions 后 _headers/_redirects 不生效，所以这里手动承接关键规则。 */
const REDIRECTS = new Map([
  ['/blog', '/community/'],
  ['/blog/', '/community/'],
  ['/creator', '/creator/'],
]);

const SECURITY = {
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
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

export async function onRequest(context) {
  const { request, next } = context;
  const url = new URL(request.url);
  const redirect = REDIRECTS.get(url.pathname);

  if (redirect && (request.method === 'GET' || request.method === 'HEAD')) {
    return Response.redirect(url.origin + redirect, 301);
  }

  if ((request.method !== 'GET' && request.method !== 'HEAD') || !isHtml(request, url)) {
    return next();
  }

  const isAdmin = url.pathname === '/admin' || url.pathname.startsWith('/admin/');
  const isPrivate = isAdmin
    || url.pathname === '/account' || url.pathname.startsWith('/account/')
    || url.pathname === '/notifications' || url.pathname.startsWith('/notifications/');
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
  if (isAdmin) headers.set('x-robots-tag', 'noindex, nofollow');

  const type = headers.get('content-type') || '';
  if (!isPrivate && request.method === 'GET' && res.status === 200 && type.includes('text/html') && !headers.has('set-cookie')) {
    headers.set('cache-control', 'public, max-age=0, s-maxage=300');
    const out = rebuild(res, headers, 'MISS');
    if (cache) context.waitUntil(cache.put(key, out.clone()));
    return out;
  }

  if (isPrivate) headers.set('cache-control', 'public, max-age=0, must-revalidate');
  if (res.status >= 400) headers.set('cache-control', 'no-store');
  return rebuild(res, headers, 'BYPASS');
}
