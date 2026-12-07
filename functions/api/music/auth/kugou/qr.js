import { json, seal, qrSessionCookie } from '../../_lib/session.js';
import { kugouQrCreate } from '../../_lib/kugou.js';

const QR_COOKIE = 'bz_qr_session_kugou';

export async function onRequestPost({ env }) {
  const qr = await kugouQrCreate().catch(() => null);
  if (!qr || !qr.key) return json({ error: 'qr_failed' }, 502);

  const token = await seal({
    platform: 'kugou',
    cookie: '-',
    key: qr.key,
    device: qr.device,
    exp: Date.now() + 5 * 60 * 1000,
  }, env);

  return json({ key: qr.key, image: qr.image }, 200, {
    'set-cookie': qrSessionCookie(token, 300, QR_COOKIE),
  });
}
