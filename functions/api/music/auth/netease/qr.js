import {
  json,
  neteaseFetch,
  getSetCookies,
  buildCookieJar,
  seal,
  qrSessionCookie,
} from '../../_lib/session.js';

const create = async (env) => {
  try {
    const res = await neteaseFetch('https://music.163.com/api/login/qrcode/unikey?type=1', {
      method: 'POST',
      timeout: 6000,
    });
    const data = await res.json();
    if (!data || data.code !== 200 || !data.unikey) {
      return json({ error: 'upstream' }, 502);
    }

    // 把 unikey 阶段拿到的临时 cookie 罐加密存起来，轮询时继续带上
    const jar = buildCookieJar(getSetCookies(res.headers));
    const headers = {};
    let token = '';
    if (jar) {
      token = await seal({ cookie: jar, exp: Date.now() + 5 * 60 * 1000 }, env);
      headers['set-cookie'] = qrSessionCookie(token);
    }

    return json({
      key: data.unikey,
      url: 'https://music.163.com/login?codekey=' + encodeURIComponent(data.unikey),
      token,
    }, 200, headers);
  } catch (e) {
    return json({ error: 'upstream' }, 502);
  }
};

export async function onRequestPost({ env }) {
  return create(env);
}

export async function onRequestGet({ env }) {
  return create(env);
}
