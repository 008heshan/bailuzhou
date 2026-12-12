-- ============================================================
-- 白鹭洲 · 投影封面 / 房间投票截止 / 不公开房间 / 转让主持人
-- 在 phase15 之后执行，可重复执行。
--
-- 设计要点：
--   · 投影封面存公开桶 projection-covers，路径 <uid>/<yyyymm>/<随机>.png
--   · 房间可以设为「不在列表公开」，只能靠邀请链接进
--   · 投票可以设截止时间，房主也能随时手动结束
--   · 投票写入在数据库层校验：房间开放、未结束、未过截止
--   · 房主可以转让主持人
-- ============================================================

-- ---------- 1. 投影封面 ----------

alter table public.projections add column if not exists cover_path text;

revoke all on public.projections from anon, authenticated;
grant select on public.projections to anon, authenticated;
grant insert (
  user_id, title, note, file_path, file_name, file_size,
  dim_x, dim_y, dim_z, blocks, cover_path
) on public.projections to authenticated;
grant update (title, note, status) on public.projections to authenticated;
grant delete on public.projections to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'projection-covers',
  'projection-covers',
  true,
  2097152,
  array['image/png']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists projection_covers_read on storage.objects;
create policy projection_covers_read on storage.objects
  for select using (bucket_id = 'projection-covers');

drop policy if exists projection_covers_insert on storage.objects;
create policy projection_covers_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'projection-covers'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists projection_covers_delete on storage.objects;
create policy projection_covers_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'projection-covers'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists projection_covers_admin on storage.objects;
create policy projection_covers_admin on storage.objects
  for all to authenticated
  using (bucket_id = 'projection-covers' and public.is_admin())
  with check (bucket_id = 'projection-covers' and public.is_admin());

-- ---------- 2. 房间字段 ----------

alter table public.projection_rooms
  add column if not exists is_listed boolean not null default true;
alter table public.projection_rooms
  add column if not exists vote_deadline timestamptz;
alter table public.projection_rooms
  add column if not exists votes_closed boolean not null default false;

revoke all on public.projection_rooms from anon, authenticated;
grant select on public.projection_rooms to anon, authenticated;
grant insert (title, host_id, is_listed, vote_deadline) on public.projection_rooms to authenticated;
grant update (title, status, active_item_id, vote_deadline, votes_closed)
  on public.projection_rooms to authenticated;
grant delete on public.projection_rooms to authenticated;

-- ---------- 3. 投票截止 ----------

drop policy if exists projection_room_votes_insert_member on public.projection_room_votes;
create policy projection_room_votes_insert_member on public.projection_room_votes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.projection_room_members m
      where m.room_id = room_id and m.user_id = auth.uid()
    )
    and exists (
      select 1 from public.projection_room_items i
      where i.id = item_id and i.room_id = room_id
    )
    and exists (
      select 1 from public.projection_rooms r
      where r.id = room_id
        and r.status = 'open'
        and r.votes_closed = false
        and (r.vote_deadline is null or r.vote_deadline > now())
    )
  );

-- ---------- 4. 转让主持人 ----------
-- 房主可以把主持人转给房间里的任意成员；两个人身份一起换。

create or replace function public.transfer_projection_room(p_room uuid, p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  n text;
begin
  if not exists (
    select 1 from public.projection_rooms
    where id = p_room and host_id = auth.uid()
  ) then
    raise exception 'not-room-host';
  end if;

  if not exists (
    select 1 from public.projection_room_members
    where room_id = p_room and user_id = p_user
  ) then
    raise exception 'not-room-member';
  end if;

  select nickname into n from public.profiles where id = p_user;

  update public.projection_rooms
    set host_id = p_user,
        host_name = coalesce(nullif(n, ''), '岛民')
    where id = p_room;

  update public.projection_room_members
    set role = 'guest'
    where room_id = p_room and user_id = auth.uid();

  update public.projection_room_members
    set role = 'host', display_name = coalesce(nullif(n, ''), display_name)
    where room_id = p_room and user_id = p_user;
end;
$$;

revoke all on function public.transfer_projection_room(uuid, uuid) from public;
grant execute on function public.transfer_projection_room(uuid, uuid) to authenticated;

-- ---------- 做完检查 ----------
-- select id, title, cover_path from public.projections order by created_at desc limit 20;
-- select id, title, is_listed, vote_deadline, votes_closed from public.projection_rooms
--   order by created_at desc limit 20;
-- select name from storage.objects where bucket_id = 'projection-covers' limit 20;
