-- ============================================================
-- 白鹭洲 · 八期：后台操作日志 + 邀请码管理
-- 在 phase7.sql 之后执行。可以整段重复执行。
--
-- 后台现在会给审核、删除、封存、保存等动作留一条记录。
-- 日志只允许管理员读和新增，不允许改和删。
-- ============================================================

create table if not exists public.admin_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  action text not null,
  table_name text,
  record_id text,
  detail text,
  created_at timestamptz not null default now()
);

create index if not exists admin_logs_created_idx on public.admin_logs (created_at desc);

alter table public.admin_logs enable row level security;

drop policy if exists admin_logs_read on public.admin_logs;
create policy admin_logs_read on public.admin_logs
  for select to authenticated
  using (public.is_admin());

drop policy if exists admin_logs_insert on public.admin_logs;
create policy admin_logs_insert on public.admin_logs
  for insert to authenticated
  with check (public.is_admin());

grant select, insert on public.admin_logs to authenticated;

-- 邀请码表 phase2 已经建好，这里只补一句说明：
--   active=true 启用 / false 停用
--   max_uses 最大兑换次数，used 已兑换次数
--   expires_at 为空表示不过期
-- 后台「运营 → 邀请码」可以直接新建和停用，不用再写 SQL。

-- ---------- 做完检查 ----------
-- select action, table_name, record_id, created_at
--   from public.admin_logs order by created_at desc limit 10;
