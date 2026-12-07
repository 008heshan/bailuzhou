import {
  json,
  neteaseFetch,
  getSetCookies,
  pickCookieHeader,
  seal,
  sessionCookie,
  fetchNeteaseAccount,
  publicUser,
} from '../../_lib/session.js';

export async function onRequestGet({ request, env }) {
  const key = (new URL(request.url).searchParams.get('key') || '').trim();
  if (!/^[a-f0-9-]{16,64}$/i.test(key)) {
    return json({ status: 'error', message: 'bad_key' }, 400);
  }

  let upstream;
  try {
    upstream = await neteaseFetch(
      'https://music.163.com/api/login/qrcode/client/login?key=' + encodeURIComponent(key) + '&type=1',
      { redirect: 'manual', timeout: 9000 }
    );
  } catch (e) {
    return json({ status: 'error', message: 'upstream' }, 502);
  }

  let data = null;
  try { data = await upstream.json(); } catch (e) { /* ignore */ }
  const code = data ? Number(data.code) : 0;

  if (code === 800) return json({ status: 'expired' });
  if (code === 801) return json({ status: 'waiting' });
  if (code === 802) return json({ status: 'scanned' });
  if (code !== 803) {
    return json({ status: 'error', message: 'upstream', code }, 502);
  }

  const cookie = pickCookieHeader(getSetCookies(upstream.headers));
  if (!cookie) {
    return json({ status: 'error', message: 'no_cookie' }, 502);
  }

  // 不信任二维码接口自己的昵称，拿凭证再验证一次
  const account = await fetchNeteaseAccount(cookie);
  if (!account) {
    return json({ status: 'error', message: 'verify_failed' }, 502);
  }

  const user = publicUser(account);
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const token = await seal({ platform: 'netease', cookie, user, exp }, env);

  return json({ status: 'ok', user }, 200, {
    'set-cookie': sessionCookie(token),
  });
}
