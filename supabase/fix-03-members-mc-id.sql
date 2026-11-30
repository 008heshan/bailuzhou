-- ============================================================
-- 修复 03：成员卡加「正版 ID」，用来取 Minecraft 皮肤头像
-- 在 SQL Editor 执行一次，可重复执行。
-- 只加一列，读写权限沿用 members 原来的策略（后台管理员可写）。
-- ============================================================

alter table public.members add column if not exists mc_id text;

comment on column public.members.mc_id is
  'Minecraft 正版 ID 或 UUID。填了前台就取皮肤正脸当头图；留空则用 avatar_url 或 initial。';

-- 检查：应该能看到 mc_id 这一列
-- select column_name, data_type from information_schema.columns
--  where table_schema = 'public' and table_name = 'members' order by ordinal_position;
