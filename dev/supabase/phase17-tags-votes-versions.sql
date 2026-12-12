-- ============================================================
-- phase17 · 标签 / 投票增强 / 版本快照
-- 前置：phase14、phase15、phase16
-- 在 Supabase SQL Editor 里整段执行，重复执行无害。
-- ============================================================

-- ---------- 1. 投影标签 ----------
-- 一个投影最多 3 个标签，前端限制；数据库只保证是文本数组。
alter table public.projections add column if not exists tags text[];

grant insert (tags) on public.projections to authenticated;

create index if not exists projections_tags_idx
  on public.projections using gin (tags);

-- ---------- 2. 房间投票增强 ----------
-- 多选：同一个成员可以给多个展品投票（投票表本来就是「展品 + 人」联合主键）。
-- 匿名：界面上不展示投票人名字，只显示票数。
alter table public.projection_rooms
  add column if not exists allow_multi boolean not null default true;
alter table public.projection_rooms
  add column if not exists anonymous_votes boolean not null default false;

grant insert (allow_multi, anonymous_votes) on public.projection_rooms to authenticated;
grant update (allow_multi, anonymous_votes) on public.projection_rooms to authenticated;

-- 成员权重：主持人可以把某个人的票算成 2 票、3 票。
alter table public.projection_room_members
  add column if not exists weight integer not null default 1;

alter table public.projection_room_members
  drop constraint if exists projection_room_members_weight_check;
alter table public.projection_room_members
  add constraint projection_room_members_weight_check check (weight between 1 and 9);

grant update (weight) on public.projection_room_members to authenticated;

drop policy if exists projection_room_members_update_host on public.projection_room_members;
create policy projection_room_members_update_host on public.projection_room_members
  for update to authenticated
  using (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and r.host_id = auth.uid()
    )
  )
  with check (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and r.host_id = auth.uid()
    )
  );

-- 投票权重在写入时从成员表取，前端改不了自己的票重。
alter table public.projection_room_votes
  add column if not exists weight integer not null default 1;

create or replace function public.projection_votes_prepare()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  w integer;
begin
  select m.weight into w
  from public.projection_room_members m
  where m.room_id = new.room_id and m.user_id = new.user_id;
  new.weight := coalesce(w, 1);
  return new;
end;
$$;

drop trigger if exists projection_votes_prepare on public.projection_room_votes;
create trigger projection_votes_prepare before insert on public.projection_room_votes
  for each row execute function public.projection_votes_prepare();

-- ---------- 3. 版本快照 ----------
-- 每次「更新版本」都会把上一版的文件信息留在下面这张表里；
-- 旧文件本身不删，仍然可以从存储里下载。
create table if not exists public.projection_versions (
  id uuid primary key default gen_random_uuid(),
  projection_id uuid not null references public.projections (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  file_path text not null,
  file_name text not null,
  file_size bigint not null default 0,
  dim_x integer not null default 0,
  dim_y integer not null default 0,
  dim_z integer not null default 0,
  blocks integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists projection_versions_projection_idx
  on public.projection_versions (projection_id, created_at desc);

alter table public.projection_versions enable row level security;

revoke all on public.projection_versions from anon, authenticated;
grant select, insert on public.projection_versions to authenticated;

drop policy if exists projection_versions_read_own on public.projection_versions;
create policy projection_versions_read_own on public.projection_versions
  for select to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.projections p
      where p.id = projection_id and p.user_id = auth.uid()
    )
    or public.is_admin()
  );

drop policy if exists projection_versions_insert_own on public.projection_versions;
create policy projection_versions_insert_own on public.projection_versions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.projections p
      where p.id = projection_id and p.user_id = auth.uid()
    )
  );

-- ---------- 4. 替换投影文件 ----------
-- 更新版本时，先把旧文件信息写进版本表，再把投影指向新文件。
-- 走 security definer，是因为 projection 的 file_path 没有对普通用户开放 update 权限。
create or replace function public.replace_projection_file(
  p_projection uuid,
  p_file_path text,
  p_file_name text,
  p_file_size bigint,
  p_dim_x integer,
  p_dim_y integer,
  p_dim_z integer,
  p_blocks integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v public.projections%rowtype;
begin
  select * into v from public.projections where id = p_projection for update;
  if not found then raise exception 'projection-not-found'; end if;
  if v.user_id <> auth.uid() then raise exception 'not-owner'; end if;

  insert into public.projection_versions
    (projection_id, user_id, file_path, file_name, file_size, dim_x, dim_y, dim_z, blocks)
  values
    (v.id, v.user_id, v.file_path, v.file_name, v.file_size, v.dim_x, v.dim_y, v.dim_z, v.blocks);

  update public.projections set
    file_path = p_file_path,
    file_name = coalesce(nullif(btrim(p_file_name), ''), file_name),
    file_size = coalesce(p_file_size, file_size),
    dim_x = coalesce(p_dim_x, dim_x),
    dim_y = coalesce(p_dim_y, dim_y),
    dim_z = coalesce(p_dim_z, dim_z),
    blocks = coalesce(p_blocks, blocks)
  where id = v.id;
end;
$$;

grant execute on function public.replace_projection_file(
  uuid, text, text, bigint, integer, integer, integer, integer
) to authenticated;

-- 执行完可以自查：
-- select id, title, tags from public.projections order by created_at desc limit 5;
-- select id, title, allow_multi, anonymous_votes from public.projection_rooms limit 5;
-- select * from public.projection_versions order by created_at desc limit 5;
