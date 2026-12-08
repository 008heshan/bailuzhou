import { seal } from '../../_lib/session.js';
import {
  qqCreateQr,
  qqQrLogin,
  normalizeQqCookie,
  fetchQqProfile,
  qqUser,
} from '../../_lib/qq.js';
import { createQqQrListener } from '../../_lib/qqmqtt.js';
import { allowRequest, rateLimited } from '../../_lib/ratelimit.js';

const encoder = new TextEncoder();

const eventCookie = (cookies, name) => {
  if (!cookies || typeof cookies !== 'object') return '';
  const box = cookies[name];
  if (typeof box === 'string') return box.trim();
  if (box && typeof box.value === 'string') return box.value.trim();
  return '';
};

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const verifyCredential = async (session) => {
  const creds = normalizeQqCookie(session.cookie);
  if (!creds.uin || !creds.key) throw new Error('no_cookie');
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const profile = await fetchQqProfile(creds).catch(() => null);
    if (profile) {
      const user = qqUser(profile, creds);
      return { creds, user };
    }
    if (attempt === 0) await pause(350);
  }
  throw new Error('invalid_cookie');
};

const completeLogin = async (payload, qrcodeId, env) => {
  const cookies = payload && typeof payload === 'object' ? payload.cookies : null;
  const uin = eventCookie(cookies, 'qqmusic_uin');
  const ticket = eventCookie(cookies, 'qqmusic_key');
  if (!uin || !ticket) throw new Error('no_cookie');

  const exchanged = await qqQrLogin({ uin, ticket, qrcodeId });
  const { creds, user } = await verifyCredential(exchanged);
  const token = await seal({
    platform: 'qq',
    cookie: creds.cookie,
    key: creds.key,
    uin: creds.uin,
    loginType: creds.loginType,
    encryptUin: exchanged.encryptUin || '',
    user,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  }, env);
  return { user, token };
};

export async function onRequestPost({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'qr:qq', limit: 6, windowMs: 60000 }))) {
    return rateLimited(30);
  }
  let qr;
  try {
    qr = await qqCreateQr();
  } catch (e) {
    return new Response(JSON.stringify({ status: 'error', message: 'qr_failed' }), {
      status: 502,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }

  const ttl = Math.max(30, Math.min(180, Number(qr.expiresIn) || 180)) * 1000;
  const events = [];
  let wake = null;
  let closed = false;
  let channelDown = false;
  let heartbeat = 0;
  let listener = null;

  const pushEvent = (event) => {
    events.push(event);
    if (wake) {
      const resolve = wake;
      wake = null;
      resolve();
    }
  };

  const nextEvent = () => {
    if (events.length) return Promise.resolve(events.shift());
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        wake = null;
        resolve(null);
      }, 1200);
      wake = () => {
        clearTimeout(timer);
        resolve(events.shift() || null);
      };
    });
  };

  const stream = new ReadableStream({
    async start(controller) {
      const write = (value) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(JSON.stringify(value) + '\n'));
        } catch (e) {
          closed = true;
        }
      };

      listener = createQqQrListener(qr.qrcodeId, pushEvent, ttl);
      listener.done.then(() => {
        channelDown = true;
        if (wake) { const resolve = wake; wake = null; resolve(); }
      }, () => {
        channelDown = true;
        if (wake) { const resolve = wake; wake = null; resolve(); }
      });
      try {
        await listener.ready;
      } catch (e) {
        console.error('[qq-qr] MQTT 通道连接失败');
        write({ status: 'error', message: 'connect_failed' });
        closed = true;
        try { controller.close(); } catch (err) { /* 已关闭 */ }
        return;
      }
      write({ status: 'qr', image: qr.image });
      heartbeat = setInterval(() => write({ status: 'waiting' }), 20000);

      const deadline = Date.now() + ttl;
      let finished = false;
      try {
        while (!closed && Date.now() < deadline) {
          const event = await nextEvent();
          if (closed) break;
          if (!event) {
            if (channelDown) break;
            continue;
          }
          if (event.type === 'scanned') {
            write({ status: 'scanned' });
            continue;
          }
          if (event.type === 'canceled') {
            write({ status: 'error', message: 'canceled' });
            finished = true;
            break;
          }
          if (event.type === 'timeout') {
            write({ status: 'expired' });
            finished = true;
            break;
          }
          if (event.type === 'loginFailed') {
            write({ status: 'error', message: 'rejected' });
            finished = true;
            break;
          }
          if (event.type === 'cookies') {
            write({ status: 'scanned' });
            try {
              const result = await completeLogin(event.payload, qr.qrcodeId, env);
              write({ status: 'ok', user: result.user, token: result.token });
            } catch (e) {
              const message = e && e.message === 'no_cookie' ? 'no_cookie' : 'login_failed';
              console.error('[qq-qr] 登录换票失败', message);
              write({ status: 'error', message });
            }
            finished = true;
            break;
          }
        }
        if (!closed && !finished) write({ status: 'expired' });
      } finally {
        closed = true;
        clearInterval(heartbeat);
        if (listener) listener.close();
        try { controller.close(); } catch (e) { /* 已关闭 */ }
      }
    },
    cancel() {
      closed = true;
      clearInterval(heartbeat);
      if (listener) listener.close();
    },
  });

  return new Response(stream, {
    status: 200,
    headers: {
      'content-type': 'application/x-ndjson; charset=utf-8',
      'cache-control': 'no-store',
      'x-accel-buffering': 'no',
    },
  });
}
