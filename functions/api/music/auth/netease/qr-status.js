import {
  json,
  buildCookieJar,
  pickCookieHeader,
  fetchNeteaseAccount,
  publicUser,
  seal,
  sessionCookie,
} from '../../_lib/session.js';
import { weapiFetch } from '../../_lib/weapi.js';

const RISK_CODES = new Set([8821, 8870, 703, 10004, 10511, 8860]);
const hasMusicU = (jar) => /(^|;\s*)MUSIC_U=/.test(jar || '');

const completeLogin = async (jar, data, env) => {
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
};

const poll = (key, timeout) => weapiFetch(
  'https://music.163.com/weapi/login/qrcode/client/login',
  { key, type: 1 },
  { timeout }
);

export async function onRequestGet({ request, env }) {
  const key = (new URL(request.url).searchParams.get('key') || '').trim();
  if (!/^[a-f0-9-]{16,64}$/i.test(key)) {
    return json({ status: 'error', message: 'bad_key' }, 400);
  }

  let result;
  try {
    result = await poll(key, 8000);
  } catch (e) {
    return json({ status: 'error', message: 'upstream' }, 502);
  }

  const data = result.data;
  const code = data ? Number(data.code) : 0;

  if (code === 800) return json({ status: 'expired' });
  if (code === 801 || code === 802) {
    return json({ status: code === 802 ? 'scanned' : 'waiting' });
  }

  if (code === 803) {
    let jar = buildCookieJar(result.cookies);

    // 少数节点会慢一拍，再补拉一次
    if (!hasMusicU(jar)) {
      try {
        const retry = await poll(key, 5000);
        const retryJar = buildCookieJar(retry.cookies);
        if (hasMusicU(retryJar)) jar = retryJar;
      } catch (e) {
        /* 继续用已有 cookie 判断 */
      }
    }

    if (!hasMusicU(jar)) {
      return json({ status: 'error', message: 'no_cookie', code: 803 });
    }
    return completeLogin(jar, data, env);
  }

  if (RISK_CODES.has(code)) {
    return json({ status: 'error', message: 'risk_control', code });
  }

  return json({ status: 'error', message: 'upstream', code }, 502);
}
