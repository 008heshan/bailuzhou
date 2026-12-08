import { json, seal, qrSessionCookie } from '../../_lib/session.js';
import { kugouQrCreate } from '../../_lib/kugou.js';
import { allowRequest, rateLimited } from '../../_lib/ratelimit.js';

const QR_COOKIE = 'bz_qr_session_kugou';

export async function onRequestPost({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'qr:kugou', limit: 10, windowMs: 60000 }))) {
    return rateLimited(30);
  }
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
