import {
  json,
  seal,
  readQrSession,
  sessionCookie,
  SESSION_COOKIES,
} from '../../_lib/session.js';
import { kugouQrPoll, kugouTokenLogin } from '../../_lib/kugou.js';

const QR_COOKIE = 'bz_qr_session_kugou';

export async function onRequestPost({ request, env }) {
  const qr = await readQrSession(request, env, QR_COOKIE);
  if (!qr || !qr.key || !qr.device) return json({ status: 'expired' });

  const poll = await kugouQrPoll(qr.key, qr.device).catch(() => null);
  if (!poll) return json({ status: 'error', message: 'upstream' }, 502);

  if (poll.status === 1) return json({ status: 'waiting' });
  if (poll.status === 2) return json({ status: 'scanned' });

  if (poll.status === 4) {
    if (!poll.userid || !poll.token) {
      return json({ status: 'error', message: 'no_cookie' }, 502);
    }
    const login = await kugouTokenLogin({
      userid: poll.userid,
      token: poll.token,
      device: qr.device,
      cookie: '',
    }).catch(() => null);
    if (!login || !login.userid || !login.token) {
      return json({ status: 'error', message: 'no_cookie' }, 502);
    }

    const user = {
      nickname: login.nickname || poll.nickname || '酷狗用户',
      avatar: login.avatar || poll.avatar || '',
      vipType: 0,
      userId: Number(login.userid) || 0,
    };
    const token = await seal({
      platform: 'kugou',
      cookie: login.cookie || 't=' + login.token,
      userid: login.userid,
      token: login.token,
      dfid: login.dfid || '-',
      device: login.device || qr.device,
      user,
      exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
    }, env);

    return json({ status: 'ok', user }, 200, {
      'set-cookie': sessionCookie(token, undefined, SESSION_COOKIES.kugou),
    });
  }

  return json({ status: 'expired' });
}
