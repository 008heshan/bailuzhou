-- ============================================================
-- 修复 02：成员要能看到自己「待审核」的投稿
-- 原来的读规则只放已发布的，作者自己反而看不见未过审的那条。
-- 在 SQL Editor 执行一次，可重复执行。
-- ============================================================

drop policy if exists posts_read_own on public.posts;
create policy posts_read_own on public.posts
  for select to authenticated
  using (author_id = auth.uid());

-- 检查：应该能看到 read_own 和 read_published 两条 select 策略
-- select polname, cmd from pg_policies where schemaname='public' and tablename='posts';
