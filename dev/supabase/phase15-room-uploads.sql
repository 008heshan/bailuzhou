-- ============================================================
-- 白鹭洲 · 房间私密上传
-- 在 phase14 之后执行，可重复执行。
--
-- 设计要点：
--   · 主持人在房间里上传的投影只属于这个房间，不进公共投影库
--   · 文件放私有桶 room-projections，路径第一段是房间 id
--   · 只有房间成员（登录后进过房间）能拿到签名地址播放，
--     房间外的人即使看到路径也读不到文件
--   · 展品要么是投影库里的投影，要么是房间上传，二选一
-- ============================================================

-- ---------- 1. 房间上传表 ----------

create table if not exists public.projection_room_uploads (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.projection_rooms (id) on delete cascade,
  uploaded_by uuid not null references auth.users (id) on delete cascade,
  title text not null,
  file_path text not null,
  file_name text not null,
  file_size bigint not null default 0,
  dim_x int not null default 0,
  dim_y int not null default 0,
  dim_z int not null default 0,
  blocks int not null default 0,
  created_at timestamptz not null default now(),
  constraint projection_room_uploads_title_check check (char_length(title) between 1 and 60),
  constraint projection_room_uploads_file_check check (file_size > 0 and file_size <= 33554432)
);

create index if not exists projection_room_uploads_room_idx
  on public.projection_room_uploads (room_id, created_at desc);

-- ---------- 2. 展品表接上私密上传 ----------

alter table public.projection_room_items
  add column if not exists upload_id uuid;

do $$
begin
  alter table public.projection_room_items
    add constraint projection_room_items_upload_fk
    foreign key (upload_id) references public.projection_room_uploads (id) on delete cascade;
exception
  when duplicate_object then null;
end $$;

alter table public.projection_room_items
  alter column projection_id drop not null;

alter table public.projection_room_items
  drop constraint if exists projection_room_items_source_check;
alter table public.projection_room_items
  add constraint projection_room_items_source_check
  check (num_nonnulls(projection_id, upload_id) = 1);

-- ---------- 3. 权限 ----------

alter table public.projection_room_uploads enable row level security;

revoke all on public.projection_room_uploads from anon, authenticated;
grant select on public.projection_room_uploads to anon, authenticated;
grant insert (
  room_id, uploaded_by, title, file_path, file_name, file_size,
  dim_x, dim_y, dim_z, blocks
) on public.projection_room_uploads to authenticated;
grant delete on public.projection_room_uploads to authenticated;

drop policy if exists projection_room_uploads_read on public.projection_room_uploads;
create policy projection_room_uploads_read on public.projection_room_uploads
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and (r.status = 'open' or r.host_id = auth.uid())
    )
  );

drop policy if exists projection_room_uploads_insert_host on public.projection_room_uploads;
create policy projection_room_uploads_insert_host on public.projection_room_uploads
  for insert to authenticated
  with check (
    uploaded_by = auth.uid()
    and exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and r.host_id = auth.uid() and r.status = 'open'
    )
  );

drop policy if exists projection_room_uploads_delete_host on public.projection_room_uploads;
create policy projection_room_uploads_delete_host on public.projection_room_uploads
  for delete to authenticated
  using (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and r.host_id = auth.uid()
    )
  );

-- 展品表的插入列要带上 upload_id
revoke all on public.projection_room_items from anon, authenticated;
grant select on public.projection_room_items to anon, authenticated;
grant insert (room_id, projection_id, upload_id, position, added_by)
  on public.projection_room_items to authenticated;
grant update (position) on public.projection_room_items to authenticated;
grant delete on public.projection_room_items to authenticated;

-- ---------- 4. 私有存储桶 ----------
-- 路径约定：<room_id>/<随机名>.litematic
-- 桶不公开，只有房间成员能通过签名地址读取

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'room-projections',
  'room-projections',
  false,
  33554432,
  array['application/octet-stream', 'application/gzip', 'application/x-gzip']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists room_projections_storage_read on storage.objects;
create policy room_projections_storage_read on storage.objects
  for select to authenticated
  using (
    bucket_id = 'room-projections'
    and exists (
      select 1 from public.projection_room_members m
      where m.user_id = auth.uid()
        and m.room_id::text = (storage.foldername(name))[1]
    )
  );

drop policy if exists room_projections_storage_insert on storage.objects;
create policy room_projections_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'room-projections'
    and exists (
      select 1 from public.projection_rooms r
      where r.id::text = (storage.foldername(name))[1]
        and r.host_id = auth.uid()
        and r.status = 'open'
    )
  );

drop policy if exists room_projections_storage_delete on storage.objects;
create policy room_projections_storage_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'room-projections'
    and exists (
      select 1 from public.projection_rooms r
      where r.id::text = (storage.foldername(name))[1]
        and r.host_id = auth.uid()
    )
  );

-- ---------- 做完检查 ----------
-- select id, room_id, title, file_size, created_at
--   from public.projection_room_uploads order by created_at desc limit 20;
-- select id, room_id, projection_id, upload_id
--   from public.projection_room_items where upload_id is not null limit 20;
-- select name, (storage.foldername(name))[1] as room_folder
--   from storage.objects where bucket_id = 'room-projections' order by created_at desc limit 20;
