/* ============================================================
   一起听 · 单个房间
   ------------------------------------------------------------
   GET  /api/music/rooms/:id            读房间（?beat=1 顺带报个到）
   POST /api/music/rooms/:id            { action }

   action:
     join   进房间（写成员表）
     beat   心跳（只更新时间）
     state  主持人同步曲目 / 进度
     leave  离开；主持人是「结束」
     end    主持人结束房间
   ============================================================ */

import { json } from '../_lib/session.js';
import { allowRequest, rateLimited } from '../_lib/ratelimit.js';
import {
  identify, identityOf, rest, shapeRoom, enc, ROOM_SELECT,
} from '../_lib/room-auth.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const clamp = (v) => Math.max(0, Math.min(24 * 60 * 60 * 1000, Math.round(Number(v) || 0)));

const readRoom = async (env, id) => {
  const { ok, data } = await rest(
    env,
    'music_rooms?' + ROOM_SELECT + '&id=eq.' + enc(id) + '&limit=1'
  );
  if (!ok) return undefined;
  return Array.isArray(data) ? (data[0] || null) : undefined;
};

const endRoom = async (env, id) => rest(env, 'music_rooms?id=eq.' + enc(id), {
  method: 'PATCH',
  headers: { Prefer: 'return=minimal' },
  body: JSON.stringify({ ended_at: new Date().toISOString(), playing: false }),
});

const dropMember = async (env, id, key) => rest(
  env,
  'music_room_members?room_id=eq.' + enc(id) + '&member_key=eq.' + enc(key),
  { method: 'DELETE', headers: { Prefer: 'return=minimal' } }
);

const upsertMember = async (env, id, me) => rest(
  env,
  'music_room_members?on_conflict=room_id,member_key',
  {
    method: 'POST',
    headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
    body: JSON.stringify([{
      room_id: id,
      member_key: me.key,
      name: me.nickname,
      avatar: me.avatar,
      last_seen: new Date().toISOString(),
    }]),
  }
);

export async function onRequestGet({ request, env, params }) {
  if (!(await allowRequest(request, env, { bucket: 'music-room-poll', limit: 240, windowMs: 60 * 1000 }))) {
    return rateLimited(10);
  }
  const id = params && params.id;
  if (!UUID.test(String(id || ''))) return json({ error: 'bad_id' }, 400);

  const me = await identify(request, env);
  if (me && new URL(request.url).searchParams.get('beat') === '1') {
    await upsertMember(env, id, me);
  }

  const row = await readRoom(env, id);
  if (row === undefined) return json({ error: 'upstream' }, 502);
  if (!row || row.ended_at) return json({ ended: true, room: null, me: identityOf(me) });

  return json({ room: shapeRoom(row, me), me: identityOf(me) });
}

export async function onRequestPost({ request, env, params }) {
  if (!(await allowRequest(request, env, { bucket: 'music-room-act', limit: 120, windowMs: 60 * 1000 }))) {
    return rateLimited(15);
  }
  const id = params && params.id;
  if (!UUID.test(String(id || ''))) return json({ error: 'bad_id' }, 400);

  const me = await identify(request, env);
  if (!me) {
    return json({ error: 'login_required', message: '先在音乐站扫码登录一个平台账号。' }, 401);
  }

  let body = null;
  try { body = await request.json(); } catch (e) { body = null; }
  const action = String((body && body.action) || 'join');

  const row = await readRoom(env, id);
  if (row === undefined) return json({ error: 'upstream' }, 502);
  if (!row || row.ended_at) {
    return json({ ended: true, room: null, me: identityOf(me) });
  }
  const isHost = row.host_key === me.key;

  if (action === 'join' || action === 'beat') {
    await upsertMember(env, id, me);
  } else if (action === 'state') {
    if (!isHost) return json({ error: 'not_host' }, 403);
    const track = body.track && typeof body.track === 'object' ? body.track : null;
    await rest(env, 'music_rooms?id=eq.' + enc(id), {
      method: 'PATCH',
      headers: { Prefer: 'return=minimal' },
      body: JSON.stringify({
        track,
        playing: !!body.playing,
        position_ms: clamp(body.position_ms),
      }),
    });
  } else if (action === 'leave') {
    await dropMember(env, id, me.key);
    if (isHost) {
      // 主持人走了就把房间收掉，别人不会点进一个没人推流的空房
      await endRoom(env, id);
      await rest(env, 'music_room_members?room_id=eq.' + enc(id), {
        method: 'DELETE',
        headers: { Prefer: 'return=minimal' },
      });
      return json({ ended: true, room: null, me: identityOf(me) });
    }
  } else if (action === 'end') {
    if (!isHost) return json({ error: 'not_host' }, 403);
    await endRoom(env, id);
    await rest(env, 'music_room_members?room_id=eq.' + enc(id), {
      method: 'DELETE',
      headers: { Prefer: 'return=minimal' },
    });
    return json({ ended: true, room: null, me: identityOf(me) });
  } else {
    return json({ error: 'bad_action' }, 400);
  }

  const fresh = await readRoom(env, id);
  if (fresh === undefined) return json({ error: 'upstream' }, 502);
  if (!fresh || fresh.ended_at) return json({ ended: true, room: null, me: identityOf(me) });
  return json({ room: shapeRoom(fresh, me), me: identityOf(me) });
}
