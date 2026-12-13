-- ============================================================
-- 白鹭洲 · 一起听：改成按「音乐平台账号」认人
-- ------------------------------------------------------------
-- 背景：一起听原来用站点账号（auth.users + profiles.invited）识别，
-- 群里很多人是拿音乐平台扫码登录的，没有站点账号，
-- 于是被「先登录 / 账号还没激活」挡住。
--
-- 现在：开房、进房间只认网易云 / QQ 音乐 / 酷狗的平台账号；
-- 房间里记的是 host_key / member_key（形如 netease:123456）。
-- 所有写操作都走 Pages Functions（service role），
-- 浏览器只保留读，旧的写策略一并撤掉。
--
-- 执行顺序：phase18 已跑过 → 再跑这一份 → 刷新页面
-- ============================================================

-- 1) 房间：主持人换成平台身份
alter table public.music_rooms
  add column if not exists host_key text,
  add column if not exists host_avatar text;

alter table public.music_rooms alter column host_id drop not null;

create index if not exists music_rooms_host_key_idx
  on public.music_rooms (host_key)
  where ended_at is null;

-- 2) 成员：同样换成平台身份
--    旧的 (room_id, user_id) 主键要拆掉，否则平台账号进不来
alter table public.music_room_members
  add column if not exists member_key text,
  add column if not exists avatar text;

-- 先拆主键，再放开 not null：user_id 还在主键里时不允许改可空
alter table public.music_room_members
  drop constraint if exists music_room_members_pkey;

alter table public.music_room_members alter column user_id drop not null;

create unique index if not exists music_room_members_key_idx
  on public.music_room_members (room_id, member_key);

-- 3) 主持人名字：没有站点账号时别被触发器改成「岛民」
create or replace function public.music_rooms_stamp_host()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n text;
begin
  if new.host_id is not null then
    select nickname into n from public.profiles where id = new.host_id;
    new.host_name := coalesce(nullif(n, ''), nullif(new.host_name, ''), '岛民');
  else
    new.host_name := coalesce(nullif(new.host_name, ''), '岛民');
  end if;
  return new;
end;
$$;

-- 4) 写操作收回到后端
--    浏览器拿 anon key 直接写房间的时代结束了；
--    读策略保留（公开房间谁都能看，方便轮询）。
drop policy if exists music_rooms_insert on public.music_rooms;
drop policy if exists music_rooms_update_host on public.music_rooms;
drop policy if exists music_rooms_delete_host on public.music_rooms;
drop policy if exists music_room_members_self on public.music_room_members;
drop policy if exists music_room_members_update_self on public.music_room_members;
drop policy if exists music_room_members_leave on public.music_room_members;

-- 5) 旧的站点账号房间已经没有主持人推流了，直接收掉
update public.music_rooms
   set ended_at = now(), playing = false
 where ended_at is null
   and host_key is null;

-- 验证：
-- select id, name, host_key, host_name, updated_at from public.music_rooms
--  where ended_at is null order by updated_at desc limit 5;
