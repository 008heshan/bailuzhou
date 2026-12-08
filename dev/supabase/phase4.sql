-- ============================================================
-- 白鹭洲 · 四期：评论治理 / 自己的待审投稿
-- 在 phase3.sql 之后执行。可以整段重复执行。
--
-- 这一版只动权限，不动数据：
--   1. 管理员能删、能隐藏别人的评论（原来只删得掉自己的）
--   2. 评论被隐藏时，帖子上的评论数跟着减
--   3. 作者能读到自己「待审核 / 草稿」的投稿（否则账号页列不出来）
-- ============================================================

-- ---------- 1. 评论：管理员可读可改可删 ----------
-- status = visible 正常 / hidden 被管理员隐藏。
-- 隐藏而不是硬删，是为了留痕：删错了还能改回来。
--
-- 读这条别忘了：原来的读策略只放行「正常」的评论，
-- 隐藏完管理员自己也看不见了，所以要先给管理员一条全量的读。

drop policy if exists comments_read_admin on public.comments;
create policy comments_read_admin on public.comments
  for select to authenticated
  using (public.is_admin());

drop policy if exists comments_update_admin on public.comments;
create policy comments_update_admin on public.comments
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists comments_delete_admin on public.comments;
create policy comments_delete_admin on public.comments
  for delete to authenticated
  using (public.is_admin());

-- ---------- 2. 评论数：隐藏 / 恢复也要算 ----------
-- 原触发器只认 insert / delete，把评论改成 hidden 时数字不动。

create or replace function public.sync_comment_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if new.status = 'visible' then
      update public.posts set comments = comments + 1 where id = new.post_id;
    end if;
    return new;

  elsif tg_op = 'DELETE' then
    if old.status = 'visible' then
      update public.posts set comments = greatest(comments - 1, 0) where id = old.post_id;
    end if;
    return old;

  else  -- UPDATE
    if old.status = 'visible' and new.status <> 'visible' then
      update public.posts set comments = greatest(comments - 1, 0) where id = new.post_id;
    elsif old.status <> 'visible' and new.status = 'visible' then
      update public.posts set comments = comments + 1 where id = new.post_id;
    end if;
    return new;
  end if;
end;
$$;

drop trigger if exists comments_count on public.comments;
create trigger comments_count
  after insert or delete or update of status on public.comments
  for each row execute function public.sync_comment_count();

-- ---------- 3. 作者能看自己的投稿 ----------
-- 原来只有「已发布」对所有人生效，作者自己反而看不到待审的那条，
-- 账号页的「我的投稿」就永远是空的。

drop policy if exists posts_read_own on public.posts;
create policy posts_read_own on public.posts
  for select to authenticated
  using (author_id = auth.uid());

-- 顺手让作者也能读到自己那条的点赞（点赞表本来就能读，这条只是提醒：
-- likes 的 select 策略是 true，不需要改）

-- ---------- 做完检查 ----------
-- select id, author_name, status from public.comments order by created_at desc limit 10;
-- select id, title, status from public.posts where author_id = auth.uid();
