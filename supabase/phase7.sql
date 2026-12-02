-- ============================================================
-- 白鹭洲 · 七期：文章 / 评论的后台权限收紧
-- 在 phase4.sql 之后执行。可以整段重复执行。
--
-- 目标：管理员在后台只能「审核」和「删除」文章、评论，
--       不能修改标题、正文、作者等任何内容字段。
-- 前端后台已经改成只读视图；这段 SQL 是数据库层的兜底，
-- 防止有人绕过页面直接调接口改内容。
-- ============================================================

-- ---------- 1. 只允许改 status 的守门触发器 ----------
-- 只约束管理员（普通用户本来就没有文章 / 评论的 update 权限）。
-- service_role 或 SQL Editor 里 auth.uid() 为空，直接放行，方便维护。

create or replace function public.guard_review_only_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not public.is_admin() then
    return new;
  end if;

  if (to_jsonb(new) - 'status' - 'updated_at')
     is distinct from (to_jsonb(old) - 'status' - 'updated_at') then
    raise exception '管理员只能修改状态，不能修改内容';
  end if;

  return new;
end;
$$;

drop trigger if exists articles_review_guard on public.articles;
create trigger articles_review_guard
  before update on public.articles
  for each row execute function public.guard_review_only_update();

drop trigger if exists comments_review_guard on public.comments;
create trigger comments_review_guard
  before update on public.comments
  for each row execute function public.guard_review_only_update();

-- ---------- 2. 加入报名：封存状态 ----------
-- applications.status 没有 check 约束，新增 archived 不需要改表结构。
--   open 待处理 / doing 沟通中 / done 已处理 / archived 已封存
-- 后台「加入报名」里，已处理的记录可以点「封存」，
-- 封存后会收进列表底部的存档，不再占用主列表。

-- ---------- 做完检查 ----------
-- 注意：SQL Editor 里 auth.uid() 为空，不会触发守门条，
-- 要验证请用管理员账号登录后台，或带上用户 JWT 调 REST 接口。
-- 1) 用管理员账号试着改文章标题，应该报错「管理员只能修改状态」：
--    update public.articles set title = title || 'x' limit 1;
-- 2) 只改状态应该成功：
--    update public.articles set status = 'published' where id = '...';
-- 3) 报名封存 / 解封：
--    update public.applications set status = 'archived' where id = '...';
--    update public.applications set status = 'done' where id = '...';
