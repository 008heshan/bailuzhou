/* ============================================================
   一起听 · 身份与数据库入口
   ------------------------------------------------------------
   房间里认的是「音乐平台账号」：网易云 / QQ 音乐 / 酷狗，
   不再看站点账号（auth.users / profiles.invited）。

   平台凭证在 HttpOnly cookie 里（见 _lib/session.js），
   所以身份只能在服务端解出来，浏览器拿不到也伪造不了。
   key 形如 netease:123456，房间行的 host_key / member_key 都用它。
   ============================================================ */

import { readSession, SESSION_COOKIES } from './session.js';

const SUPABASE_URL = 'https://uunkxpdefnwvdhtfngvt.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_BfqcDYrqOLAQ3zj6GQQxvA_g9bt-KT5';

/* 同一浏览器可能同时登了多个平台：按这个顺序认人，和前端展示一致 */
const SOURCES = [
  ['netease', '网易云'],
  ['qq', 'QQ 音乐'],
  ['kugou', '酷狗音乐'],
];

export const identify = async (request, env) => {
  const sessions = await Promise.all(
    SOURCES.map(([name]) => readSession(request, env, SESSION_COOKIES[name]))
  );
  for (let i = 0; i < SOURCES.length; i += 1) {
    const [source, label] = SOURCES[i];
    const data = sessions[i];
    if (!data) continue;
    const user = data.user || {};
    const uid = String(user.userId || data.uin || '').trim();
    if (!uid || uid === '0') continue;
    return {
      key: source + ':' + uid,
      source,
      label,
      nickname: String(user.nickname || label + '用户').slice(0, 24),
      avatar: String(user.avatar || ''),
    };
  }
  return null;
};

/* 只有身份，不带任何用户信息，给 /auth/me 复用 */
export const identityOf = (me) => (me
  ? { key: me.key, source: me.source, label: me.label, nickname: me.nickname, avatar: me.avatar }
  : null);

/* ---------- Supabase（service role；没配就退回 anon key） ---------- */

export const rest = async (env, path, init = {}) => {
  const url = ((env && env.SUPABASE_URL) || SUPABASE_URL).replace(/\/$/, '');
  const key = (env && env.SUPABASE_SERVICE_ROLE_KEY)
    || (env && env.SUPABASE_ANON_KEY)
    || SUPABASE_ANON_KEY;
  const res = await fetch(url + '/rest/v1/' + path, {
    ...init,
    headers: {
      apikey: key,
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
      ...(init.headers || {}),
    },
    signal: AbortSignal.timeout(6000),
  });
  const text = await res.text();
  let data = null;
  if (text) {
    try { data = JSON.parse(text); } catch (e) { data = null; }
  }
  return { ok: res.ok, status: res.status, data };
};

export const enc = (value) => encodeURIComponent(String(value == null ? '' : value));

/* 主持人 90 秒没动静就当房间死了（后台标签页的定时器会被压到一分钟一次） */
export const STALE_MS = 90000;

export const isStale = (room) => {
  const t = new Date((room && (room.updated_at || room.created_at)) || 0).getTime();
  return !t || Date.now() - t > STALE_MS;
};

/* 数据库行 → 前端用的形状 */
export const shapeRoom = (row, me) => {
  if (!row) return null;
  const now = Date.now();
  const members = (Array.isArray(row.music_room_members) ? row.music_room_members : [])
    .filter((m) => now - new Date(m.last_seen || 0).getTime() < 60000)
    .map((m) => ({
      key: m.member_key,
      name: m.name || '岛民',
      avatar: m.avatar || '',
      last_seen: m.last_seen,
    }));
  return {
    id: row.id,
    name: row.name || '一起听',
    host_key: row.host_key || '',
    host_name: row.host_name || '岛民',
    host_avatar: row.host_avatar || '',
    track: row.track || null,
    playing: !!row.playing,
    position_ms: Number(row.position_ms) || 0,
    updated_at: row.updated_at || row.created_at,
    members,
    online: members.length,
    role: me && row.host_key === me.key ? 'host' : 'listener',
    mine: !!(me && row.host_key === me.key),
  };
};

export const ROOM_SELECT = 'select=id,name,host_key,host_name,host_avatar,track,playing,position_ms,created_at,updated_at,ended_at,'
  + 'music_room_members(member_key,name,avatar,last_seen)';

/* 成员登记：先改、改不到再插。
   不用 upsert(on_conflict)，那样必须依赖 (room_id, member_key) 上的唯一索引，
   迁移没跑全时会静默失败。 */
export const touchMember = async (env, roomId, me) => {
  const now = new Date().toISOString();
  const filter = 'music_room_members?room_id=eq.' + enc(roomId) + '&member_key=eq.' + enc(me.key);

  const patch = await rest(env, filter + '&select=room_id', {
    method: 'PATCH',
    headers: { Prefer: 'return=representation' },
    body: JSON.stringify({ name: me.nickname, avatar: me.avatar, last_seen: now }),
  });
  if (patch.ok && Array.isArray(patch.data) && patch.data.length) return true;

  const ins = await rest(env, 'music_room_members', {
    method: 'POST',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({
      room_id: roomId,
      member_key: me.key,
      name: me.nickname,
      avatar: me.avatar,
      last_seen: now,
    }),
  });
  if (ins.ok) return true;

  // 并发时可能刚好被别人插进去了，再补一次更新
  console.error('room member insert failed', ins.status, JSON.stringify(ins.data));
  const again = await rest(env, filter, {
    method: 'PATCH',
    headers: { Prefer: 'return=minimal' },
    body: JSON.stringify({ last_seen: now }),
  });
  return again.ok;
};
