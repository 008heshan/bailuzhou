/* ============================================================
   一起听 · 房间列表 / 开房
   ------------------------------------------------------------
   GET  /api/music/rooms   列出还活着的房间
   POST /api/music/rooms   开一个房间（必须有音乐平台账号）

   身份只认平台账号（netease / qq / kugou），不碰站点账号。
   ============================================================ */

import { json } from '../_lib/session.js';
import { allowRequest, rateLimited } from '../_lib/ratelimit.js';
import {
  identify, identityOf, rest, shapeRoom, isStale, enc, ROOM_SELECT,
} from '../_lib/room-auth.js';

const clamp = (v) => Math.max(0, Math.min(24 * 60 * 60 * 1000, Math.round(Number(v) || 0)));

const liveRooms = async (env) => {
  const { ok, data } = await rest(
    env,
    'music_rooms?' + ROOM_SELECT + '&ended_at=is.null&order=created_at.desc&limit=20'
  );
  if (!ok) return null;
  return Array.isArray(data) ? data : [];
};

export async function onRequestGet({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'music-room-list', limit: 90, windowMs: 60 * 1000 }))) {
    return rateLimited(20);
  }
  const rows = await liveRooms(env);
  if (!rows) return json({ error: 'upstream' }, 502);

  const me = await identify(request, env);
  const rooms = rows
    .filter((row) => !isStale(row) || (me && row.host_key === me.key))
    .map((row) => shapeRoom(row, me));

  return json({ signed: !!me, me: identityOf(me), rooms });
}

export async function onRequestPost({ request, env }) {
  if (!(await allowRequest(request, env, { bucket: 'music-room-create', limit: 12, windowMs: 60 * 1000 }))) {
    return rateLimited(30);
  }
  const me = await identify(request, env);
  if (!me) {
    return json({ error: 'login_required', message: '先在音乐站扫码登录一个平台账号（网易云 / QQ 音乐 / 酷狗）。' }, 401);
  }

  let body = null;
  try { body = await request.json(); } catch (e) { body = null; }
  body = body || {};

  // 一个人只留一个房间：旧的先收掉，避免列表里出现一堆同主人的空房
  await rest(env, 'music_rooms?host_key=eq.' + enc(me.key) + '&ended_at=is.null', {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ ended_at: new Date().toISOString(), playing: false }),
  });

  const track = body.track && typeof body.track === 'object' ? body.track : null;
  const { ok, data } = await rest(env, 'music_rooms?select=*', {
    method: 'POST',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({
      host_key: me.key,
      host_name: me.nickname,
      host_avatar: me.avatar,
      name: String(body.name || '一起听').slice(0, 24),
      is_public: true,
      track,
      playing: !!body.playing,
      position_ms: clamp(body.position_ms),
    }),
  });
  if (!ok) return json({ error: 'upstream' }, 502);

  const row = Array.isArray(data) ? data[0] : data;
  if (!row) return json({ error: 'upstream' }, 502);

  // 开房的人自动进成员表，人数从 1 起
  await rest(env, 'music_room_members?on_conflict=room_id,member_key', {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{
      room_id: row.id,
      member_key: me.key,
      name: me.nickname,
      avatar: me.avatar,
      last_seen: new Date().toISOString(),
    }]),
  });

  const full = await rest(env, 'music_rooms?' + ROOM_SELECT + '&id=eq.' + enc(row.id) + '&limit=1');
  const fresh = full.ok && Array.isArray(full.data) ? full.data[0] : row;
  return json({ room: shapeRoom(fresh, me), me: identityOf(me) });
}
