-- ============================================================
-- 白鹭洲 · 公共投影库
-- 在 phase12 之后执行，可重复执行。
--
-- 设计要点：
--   · 任何登录账号都能上传 .litematic，上传后直接公开
--   · 每人最多 20 个，作者名统一从资料卡取
--   · 文件放 Supabase Storage 的 projections 桶，公开可读；
--     写入只允许自己的 uuid 文件夹
--   · 本人可以删除自己的投影；管理员可以删除/隐藏任何投影
-- ============================================================

-- ---------- 1. 投影表 ----------

create table if not exists public.projections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text,
  title text not null,
  note text,
  file_path text not null,
  file_name text not null,
  file_size bigint not null default 0,
  dim_x int not null default 0,
  dim_y int not null default 0,
  dim_z int not null default 0,
  blocks int not null default 0,
  status text not null default 'published',   -- published 公开 / hidden 隐藏
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projections_title_check check (char_length(title) between 1 and 60),
  constraint projections_note_check check (note is null or char_length(note) <= 200),
  constraint projections_file_check check (file_size > 0 and file_size <= 33554432),
  constraint projections_status_check check (status in ('published', 'hidden'))
);

create index if not exists projections_created_idx
  on public.projections (status, created_at desc);

create index if not exists projections_user_idx
  on public.projections (user_id, created_at desc);

drop trigger if exists projections_touch on public.projections;
create trigger projections_touch before update on public.projections
  for each row execute function public.touch_updated_at();

-- 作者名不让前端随便填；顺便做每人 20 个的上限
create or replace function public.projections_prepare()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n text;
  c int;
begin
  new.title := left(btrim(coalesce(new.title, '')), 60);
  if new.title = '' then raise exception 'projection-title-empty'; end if;
  new.note := nullif(left(btrim(coalesce(new.note, '')), 200), '');
  new.file_name := left(coalesce(nullif(btrim(new.file_name), ''), 'projection.litematic'), 120);
  new.status := 'published';

  select nickname into n from public.profiles where id = new.user_id;
  new.author_name := coalesce(nullif(n, ''), '岛民');

  select count(*) into c from public.projections where user_id = new.user_id;
  if c >= 20 then raise exception 'projection-limit'; end if;

  return new;
end;
$$;

drop trigger if exists projections_prepare on public.projections;
create trigger projections_prepare before insert on public.projections
  for each row execute function public.projections_prepare();

-- ---------- 2. 权限 ----------

alter table public.projections enable row level security;

revoke all on public.projections from anon, authenticated;

grant select on public.projections to anon, authenticated;

grant insert (
  user_id, title, note, file_path, file_name, file_size,
  dim_x, dim_y, dim_z, blocks
) on public.projections to authenticated;

-- 更新只留给管理员策略（改标题/备注/隐藏）
grant update (title, note, status) on public.projections to authenticated;
grant delete on public.projections to authenticated;

drop policy if exists projections_read_public on public.projections;
create policy projections_read_public on public.projections
  for select to anon, authenticated
  using (status = 'published');

drop policy if exists projections_read_own on public.projections;
create policy projections_read_own on public.projections
  for select to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists projections_insert_own on public.projections;
create policy projections_insert_own on public.projections
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists projections_delete_own on public.projections;
create policy projections_delete_own on public.projections
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

drop policy if exists projections_admin_update on public.projections;
create policy projections_admin_update on public.projections
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------- 3. 存储桶 ----------
-- 路径约定：<uid>/<yyyymm>/<随机名>.litematic
-- 只收压缩 NBT 相关的 content-type，避免公开桶被拿来托管网页

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'projections',
  'projections',
  true,
  33554432,
  array['application/octet-stream', 'application/gzip', 'application/x-gzip']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists projections_storage_read on storage.objects;
create policy projections_storage_read on storage.objects
  for select using (bucket_id = 'projections');

drop policy if exists projections_storage_insert on storage.objects;
create policy projections_storage_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'projections'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists projections_storage_delete on storage.objects;
create policy projections_storage_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'projections'
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.is_admin()
    )
  );

drop policy if exists projections_storage_admin on storage.objects;
create policy projections_storage_admin on storage.objects
  for all to authenticated
  using (bucket_id = 'projections' and public.is_admin())
  with check (bucket_id = 'projections' and public.is_admin());

-- ---------- 做完检查 ----------
-- select id, title, author_name, dim_x, dim_y, dim_z, blocks, created_at
--   from public.projections order by created_at desc limit 20;
-- select name, (storage.foldername(name))[1] as owner_folder
--   from storage.objects where bucket_id = 'projections' order by created_at desc limit 20;
