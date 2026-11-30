-- ============================================================
-- 白鹭洲 · 图片存储（Supabase Storage）
-- 在 SQL Editor 里整段粘贴执行一次。可以重复执行。
--
-- 建一个公开可读的 media 桶：
--   读：谁都能看（文章里的图要能被引用）
--   写：登录用户只能写自己 uuid 开头的那层文件夹；管理员哪儿都能写
-- ============================================================

-- ---------- 1. 桶 ----------
-- public = true 才有 /storage/v1/object/public/... 这种直链
-- 5MB 上限在桶这一层拦一次，前端还会先缩图
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------- 2. 策略 ----------
-- 路径约定：<uid>/<yyyymm>/<随机名>.<ext>
-- storage.foldername(name) 把路径切成数组，[1] 是第一段。

drop policy if exists media_public_read on storage.objects;
create policy media_public_read on storage.objects
  for select using (bucket_id = 'media');

drop policy if exists media_user_insert on storage.objects;
create policy media_user_insert on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists media_user_update on storage.objects;
create policy media_user_update on storage.objects
  for update to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists media_user_delete on storage.objects;
create policy media_user_delete on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'media'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- 管理员不受文件夹限制（能整理、能删别人传上来的）
drop policy if exists media_admin_all on storage.objects;
create policy media_admin_all on storage.objects
  for all to authenticated
  using (bucket_id = 'media' and public.is_admin())
  with check (bucket_id = 'media' and public.is_admin());

-- ---------- 3. 自检 ----------
-- select id, public, file_size_limit, allowed_mime_types from storage.buckets where id = 'media';
-- select name, (storage.foldername(name))[1] as owner_folder from storage.objects where bucket_id = 'media' order by created_at desc limit 20;
