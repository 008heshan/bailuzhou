import { json, seal, qrSessionCookie, getSetCookies } from '../../_lib/session.js';
import { hash33 } from '../../_lib/qq.js';

const QR_COOKIE = 'bz_qr_session_qq';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36';

const toBase64 = (bytes) => {
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(bin);
};

const cookieValue = (lines, name) => {
  for (const line of lines || []) {
    const m = /^\s*([^=;\s]+)=([^;]*)/.exec(line || '');
    if (m && m[1] === name && m[2]) return m[2];
  }
  return '';
};

export async function onRequestPost({ env }) {
  const state = Math.random().toString(36).slice(2, 10);
  const u1 = 'https://graph.qq.com/oauth2.0/login_jump?response_type=code&client_id=100497308'
    + '&redirect_uri=' + encodeURIComponent('https://y.qq.com/portal/callback.html')
    + '&scope=' + encodeURIComponent('get_user_info,get_app_friends')
    + '&state=' + state;

  let ptLoginSig = '';
  try {
    const xlogin = 'https://xui.ptlogin2.qq.com/cgi-bin/xlogin?appid=716027609&daid=383&style=33'
      + '&login_text=' + encodeURIComponent('授权并登录')
      + '&hide_title_bar=1&hide_border=1&target=self'
      + '&s_url=' + encodeURIComponent(u1)
      + '&pt_3rd_aid=100497308'
      + '&pt_feedback_link=' + encodeURIComponent('https://support.qq.com/products/77942?customInfo=.appid100497308');
    const xres = await fetch(xlogin, {
      headers: {
        referer: 'https://y.qq.com/',
        'user-agent': UA,
        accept: 'text/html,*/*',
      },
      signal: AbortSignal.timeout(9000),
    });
    ptLoginSig = cookieValue(getSetCookies(xres.headers), 'pt_login_sig');
  } catch (e) {
    ptLoginSig = '';
  }

  const url = 'https://ssl.ptlogin2.qq.com/ptqrshow?appid=716027609&e=2&l=M&s=3&d=72&v=4&t='
    + Date.now() + '&daid=383&pt_3rd_aid=100497308';
  try {
    const res = await fetch(url, {
      headers: {
        referer: 'https://xui.ptlogin2.qq.com/',
        'user-agent': UA,
        accept: 'image/*,*/*;q=0.8',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (!res.ok) return json({ error: 'qr_failed' }, 502);
    const lines = getSetCookies(res.headers);
    const qrsig = cookieValue(lines, 'qrsig');
    if (!qrsig) return json({ error: 'qr_failed' }, 502);
    const ptqrtoken = String(hash33(qrsig, 0));
    const buffer = new Uint8Array(await res.arrayBuffer());
    const image = 'data:image/png;base64,' + toBase64(buffer);
    const token = await seal({
      platform: 'qq',
      cookie: '-',
      qrsig,
      ptqrtoken,
      ptLoginSig,
      u1,
      exp: Date.now() + 5 * 60 * 1000,
    }, env);
    return json({ image, token: ptqrtoken }, 200, {
      'set-cookie': qrSessionCookie(token, 300, QR_COOKIE),
    });
  } catch (e) {
    return json({ error: 'qr_failed' }, 502);
  }
}
