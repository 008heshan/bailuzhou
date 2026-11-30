-- ============================================================
-- 修复 04：成员页分组（管理层 / 成员 / 特别鸣谢 / 老朋友）
-- 在 SQL Editor 执行一次，可重复执行。
-- 加两列：
--   section —— 这个人属于哪一段：core / member / thanks / alumni
--   tags    —— 管理层是职责标签（逗号分隔），特别鸣谢是类型
-- 老数据默认 member，不会被打乱。
-- ============================================================

alter table public.members add column if not exists section text not null default 'member';
alter table public.members add column if not exists tags text;

comment on column public.members.section is
  '所属分组：core 管理层 / member 成员 / thanks 特别鸣谢 / alumni 老朋友';
comment on column public.members.tags is
  '管理层=职责标签(逗号分隔)，特别鸣谢=类型(单值)';

-- 检查：
-- select name, section, tags from public.members order by sort;
