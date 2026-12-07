import {
  json,
  neteaseFetch,
  getSetCookies,
  pickCookieHeader,
  buildCookieJar,
  mergeCookieHeaders,
  readQrSession,
  open,
  seal,
  sessionCookie,
  qrSessionCookie,
  fetchNeteaseAccount,
  publicUser,
} from '../../_lib/session.js';

const sealQr = async (jar, env) => {
  if (!jar) return { token: '', headers: {} };
  const token = await seal({ cookie: jar, exp: Date.now() + 5 * 60 * 1000 }, env);
  return { token, headers: { 'set-cookie': qrSessionCookie(token) } };
};

export async function onRequestGet({ request, env }) {
  const params = new URL(request.url).searchParams;
  const key = (params.get('key') || '').trim();
  const tokenParam = (params.get('token') || '').trim();
  if (!/^[a-f0-9-]{16,64}$/i.test(key)) {
    return json({ status: 'error', message: 'bad_key' }, 400);
  }

  let qrSession = null;
  if (tokenParam) {
    const decoded = await open(tokenParam, env);
    if (decoded && typeof decoded.cookie === 'string' && decoded.cookie && decoded.exp > Date.now()) {
      qrSession = decoded;
    }
  }
  if (!qrSession) qrSession = await readQrSession(request, env);

  let jar = (qrSession && qrSession.cookie) || '';
  const url = 'https://music.163.com/api/login/qrcode/client/login?key=' + encodeURIComponent(key) + '&type=1';

  let upstream;
  try {
    upstream = await neteaseFetch(url, {
      redirect: 'manual',
      timeout: 5000,
      cookie: jar || undefined,
    });
  } catch (e) {
    return json({ status: 'error', message: 'upstream' }, 502);
  }

  let data = null;
  try { data = await upstream.json(); } catch (e) { /* ignore */ }
  let code = data ? Number(data.code) : 0;
  jar = mergeCookieHeaders(jar, buildCookieJar(getSetCookies(upstream.headers)));

  if (code === 800) return json({ status: 'expired' });

  if (code === 801 || code === 802) {
    const sealed = await sealQr(jar, env);
    return json({ status: code === 802 ? 'scanned' : 'waiting', token: sealed.token }, 200, sealed.headers);
  }

  if (code === 803) {
    // 有些节点会把登录 cookie 放在 803 的 redirectUrl 上，跟着走一次补齐
    if (data && data.redirectUrl) {
      try {
        const redirect = new URL(data.redirectUrl);
        const host = redirect.hostname;
        if (redirect.protocol === 'https:' && (host === 'music.163.com' || host.endsWith('.music.163.com'))) {
          const follow = await neteaseFetch(redirect.toString(), {
            redirect: 'manual',
            timeout: 4000,
            cookie: jar || undefined,
          });
          jar = mergeCookieHeaders(jar, buildCookieJar(getSetCookies(follow.headers)));
        }
      } catch (e) {
        /* 继续用已有 cookie 判断 */
      }
    }

    // 正常情况下 803 会同时下发 MUSIC_U；少数边缘节点会慢一拍，再带 cookie 补一次
    if (!/(^|;\s*)MUSIC_U=/.test(jar)) {
      try {
        const retry = await neteaseFetch(url, {
          redirect: 'manual',
          timeout: 4000,
          cookie: jar || undefined,
        });
        const retryData = await retry.json().catch(() => null);
        if (retryData && Number(retryData.code) === 803) {
          jar = mergeCookieHeaders(jar, buildCookieJar(getSetCookies(retry.headers)));
        }
      } catch (e) {
        /* 继续用已有 cookie 判断 */
      }
    }

    if (!/(^|;\s*)MUSIC_U=/.test(jar)) {
      const sealed = await sealQr(jar, env);
      return json({ status: 'error', message: 'no_cookie', code, token: sealed.token }, 502, sealed.headers);
    }

    // 只把有用的平台 cookie 放回会话，减小 cookie 体积
    const finalCookie = pickCookieHeader(jar.split(';')) || jar;
    let user = {
      nickname: (data && data.nickname) || '网易云用户',
      avatar: String((data && data.avatarUrl) || '').replace(/^http:/, 'https:'),
      vipType: 0,
      userId: 0,
    };
    const account = await fetchNeteaseAccount(finalCookie, 1500);
    if (account) user = publicUser(account);

    const token = await seal({
      platform: 'netease',
      cookie: finalCookie,
      user,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    }, env);

    return json({ status: 'ok', user }, 200, {
      'set-cookie': sessionCookie(token),
    });
  }

  return json({ status: 'error', message: 'upstream', code }, 502);
}
