-- ============================================================
-- 白鹭洲 · 十二期：浏览量收紧 + 数据留存清理
-- 在 phase11 之后执行。可以整段重复执行。
--
-- ⚠️ 先决条件：Cloudflare Pages 已经配置 SUPABASE_SERVICE_ROLE_KEY，
--    并且 /api/view 已部署。否则不要执行第 1 段，浏览量会写不进去。
--
-- 目标（与 /privacy/ 页一致）：
--   · 浏览量只允许 /api/view 代写，匿名不能直接调 RPC
--   · 已处理 / 已封存的报名：保留 180 天
--   · 已读通知：保留 90 天
--   · 已完成工单：保留 2 年
--   · 客户端错误日志不写库，由 Cloudflare 日志按平台策略过期
--
-- 清理函数不会自动执行。确认口径后，
-- 在 Supabase Dashboard 的 Cron / Scheduled Functions 里每天执行：
--   select public.cleanup_old_data();
-- ============================================================

-- ---------- 1. 浏览量 RPC 收紧 ----------
-- 只让服务端（service_role）调用，前端直接拿 anon key 调不动。
revoke execute on function public.bump_post_view(uuid) from anon, authenticated;
grant execute on function public.bump_post_view(uuid) to service_role;

-- ---------- 2. 定期清理函数 ----------

create or replace function public.cleanup_old_data()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  app_n int := 0;
  note_n int := 0;
  ticket_n int := 0;
begin
  delete from public.applications
   where status in ('done', 'archived')
     and updated_at < now() - interval '180 days';
  get diagnostics app_n = row_count;

  delete from public.notifications
   where read_at is not null
     and read_at < now() - interval '90 days';
  get diagnostics note_n = row_count;

  delete from public.tickets
   where status = 'done'
     and updated_at < now() - interval '2 years';
  get diagnostics ticket_n = row_count;

  return jsonb_build_object(
    'applications', app_n,
    'notifications', note_n,
    'tickets', ticket_n,
    'at', now()
  );
end;
$$;

revoke all on function public.cleanup_old_data() from public;
grant execute on function public.cleanup_old_data() to service_role;

-- 做完检查（可选）：
-- select public.cleanup_old_data();
-- select count(*) from public.applications where status in ('done','archived');
