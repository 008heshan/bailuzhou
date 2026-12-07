import {
  json,
  seal,
  readQrSession,
  sessionCookie,
  getSetCookies,
  SESSION_COOKIES,
} from '../../_lib/session.js';
import { normalizeQqCookie, fetchQqProfile, qqUser } from '../../_lib/qq.js';

const QR_COOKIE = 'bz_qr_session_qq';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const addCookieLine = (jar, line) => {
  const m = /^\s*([^=;\s]+)=([^;]*)/.exec(line || '');
  if (!m || !m[1] || !m[2]) return;
  if (m[2].length > 4000) return;
  jar.set(m[1], m[1] + '=' + m[2]);
};

const addCookies = (jar, lines) => {
  (lines || []).forEach((line) => addCookieLine(jar, line));
};

const cookieHeader = (jar) => Array.from(jar.values()).join('; ');

export async function onRequestPost({ request, env }) {
  const qr = await readQrSession(request, env, QR_COOKIE);
  if (!qr || !qr.qrsig || !qr.ptqrtoken) return json({ status: 'expired' });

  const state = Math.random().toString(36).slice(2, 10);
  const u1 = qr.u1 || ('https://graph.qq.com/oauth2.0/login_jump?response_type=code&client_id=100497308'
    + '&redirect_uri=' + encodeURIComponent('https://y.qq.com/portal/callback.html')
    + '&scope=' + encodeURIComponent('get_user_info,get_app_friends')
    + '&state=' + state);

  const params = new URLSearchParams({
    u1,
    ptqrtoken: String(qr.ptqrtoken),
    ptredirect: '0',
    h: '1',
    t: '1',
    g: '1',
    from_ui: '1',
    ptlang: '2052',
    action: '0-0-' + Date.now(),
    js_ver: '20102616',
    js_type: '1',
    login_sig: qr.ptLoginSig || '',
    pt_uistyle: '40',
    aid: '716027609',
    daid: '383',
    pt_3rd_aid: '100497308',
    has_onekey: '1',
  });

  const pollCookie = ['qrsig=' + qr.qrsig];
  if (qr.ptLoginSig) pollCookie.push('pt_login_sig=' + qr.ptLoginSig);

  let pollText = '';
  let pollCookies = [];
  try {
    const res = await fetch('https://ssl.ptlogin2.qq.com/ptqrlogin?' + params.toString(), {
      headers: {
        cookie: pollCookie.join('; '),
        origin: 'https://xui.ptlogin2.qq.com',
        referer: 'https://xui.ptlogin2.qq.com/',
        'user-agent': UA,
        accept: 'text/html,*/*',
      },
      signal: AbortSignal.timeout(9000),
    });
    pollText = await res.text();
    pollCookies = getSetCookies(res.headers);
  } catch (e) {
    return json({ status: 'error', message: 'upstream' }, 502);
  }

  const match = /ptuiCB\(\s*'(\d+)'\s*,\s*'[^']*'\s*,\s*'([^']*)'\s*,\s*'[^']*'\s*,\s*'([^']*)'\s*,\s*'([^']*)'\s*\)/.exec(pollText);
  const code = match ? match[1] : '';
  if (code === '66') return json({ status: 'waiting' });
  if (code === '67') return json({ status: 'scanned' });
  if (code === '65') return json({ status: 'expired' });
  if (code !== '0' || !match || !match[2]) {
    return json({ status: 'error', message: 'upstream' }, 502);
  }

  const loginUrl = match[2];
  const nickname = match[4] || 'QQ 音乐用户';
  const jar = new Map();
  addCookieLine(jar, 'qrsig=' + qr.qrsig);
  if (qr.ptLoginSig) addCookieLine(jar, 'pt_login_sig=' + qr.ptLoginSig);
  addCookies(jar, pollCookies);

  let bodyText = '';
  let current = loginUrl;
  try {
    for (let i = 0; i < 6; i += 1) {
      const res = await fetch(current, {
        redirect: 'manual',
        headers: {
          cookie: cookieHeader(jar),
          referer: 'https://xui.ptlogin2.qq.com/',
          'user-agent': UA,
          accept: 'text/html,application/xhtml+xml,*/*;q=0.8',
        },
        signal: AbortSignal.timeout(9000),
      });
      addCookies(jar, getSetCookies(res.headers));
      const location = res.headers.get('location');
      if (location) {
        current = new URL(location, current).toString();
        continue;
      }
      bodyText = await res.text().catch(() => '');
      break;
    }
  } catch (e) {
    return json({ status: 'error', message: 'upstream' }, 502);
  }

  const raw = cookieHeader(jar);
  let key = '';
  let uin = '';
  for (const [name, pair] of jar.entries()) {
    const value = pair.slice(pair.indexOf('=') + 1);
    if (name === 'qm_keyst' || name === 'qqmusic_key') key = value;
    if ((name === 'uin' || name === 'p_uin' || name === 'qqmusic_uin') && !uin) {
      const digits = /(\d{5,20})/.exec(value);
      if (digits) uin = digits[1];
    }
  }
  if (!key) {
    const keyMatch = /(?:qm_keyst|qqmusic_key)["'\s:=]+([A-Za-z0-9_-]{8,})/i.exec(bodyText);
    if (keyMatch) key = keyMatch[1];
  }
  if (!uin) {
    const uinMatch = /(?:uin|p_uin)["'\s:=]+o?(\d{5,20})/i.exec(bodyText);
    if (uinMatch) uin = uinMatch[1];
  }

  const creds = normalizeQqCookie(raw + (key ? '; qm_keyst=' + key : '') + (uin ? '; uin=' + uin : ''));
  if (!creds.key || !creds.uin) return json({ status: 'error', message: 'no_cookie' }, 502);

  const profile = await fetchQqProfile(creds).catch(() => null);
  if (!profile) return json({ status: 'error', message: 'invalid_cookie' }, 502);

  const user = qqUser(profile, creds);
  if (!user.nickname || user.nickname === 'QQ 音乐用户') user.nickname = nickname;
  const token = await seal({
    platform: 'qq',
    cookie: creds.cookie,
    key: creds.key,
    uin: creds.uin,
    loginType: creds.loginType,
    user,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  }, env);

  return json({ status: 'ok', user }, 200, {
    'set-cookie': sessionCookie(token, undefined, SESSION_COOKIES.qq),
  });
}
