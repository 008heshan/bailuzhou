-- ============================================================
-- 报名表加固（可选但建议）
-- 执行前必须：
--   1. 在 Cloudflare Pages 设置 SUPABASE_SERVICE_ROLE_KEY（不要提交到仓库）
--   2. 重新部署，确认 /api/join 已使用 service role 写入
-- 执行后匿名 key 不能再直接插入 applications，
-- 所有报名统一走 /api/join 的校验与 IP 限流。
-- ============================================================

drop policy if exists applications_insert_any on public.applications;

-- 管理员仍可读写
-- 现有 applications_admin_all 策略保持不变
