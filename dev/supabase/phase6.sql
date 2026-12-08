-- ============================================================
-- 白鹭洲 · 六期：机器坐标 + 群务选举名单
-- 在 phase5.sql 之后执行。可以整段重复执行。
--
-- 两张新表，都是「前台只读、后台可改」：
--   machines        机器坐标（可点复制）
--   election_seats  群务选举的当期名单（显示在成员页的「群务选举」一段里）
-- ============================================================

-- ---------- 1. 机器坐标 ----------

create table if not exists public.machines (
  id uuid primary key default gen_random_uuid(),
  name text not null,                        -- 机器名，例如「刷沙机」
  coords text not null,                      -- 坐标原样存，写成什么都行
  note text,                                 -- 一句说明
  sort int not null default 0,
  status text not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists machines_touch on public.machines;
create trigger machines_touch before update on public.machines
  for each row execute function public.touch_updated_at();

alter table public.machines enable row level security;

drop policy if exists machines_read_published on public.machines;
create policy machines_read_published on public.machines
  for select using (status = 'published');

drop policy if exists machines_write_admin on public.machines;
create policy machines_write_admin on public.machines
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.machines to anon;
grant select, insert, update, delete on public.machines to authenticated;

-- 首次插入：只在表为空时灌这一批，之后你在后台改的不会被覆盖
insert into public.machines (name, coords, note, sort)
select v.name, v.coords, v.note, v.sort
from (values
  ('工业二区',   '-3102 69 -99728', '包含毛、仙人掌，杀调机，小麦萝卜农场', 10),
  ('黑曜石机',   '-3792 Y 280',     null, 20),
  ('泡菜珊瑚',   '-2325 62 -98174', null, 30),
  ('猪灵交易所', '-2 184 -96551',   null, 40),
  ('刷沙机',     '2334 12 956',     null, 50),
  ('凋零骷髅',   '15490 144 24018', null, 60),
  ('蛙明灯',     '-6652 Y 315',     null, 70),
  ('沼泽刷怪塔', '29725 68 30291',  null, 80),
  ('袭击塔',     '-3117 77 -99458', null, 90)
) as v(name, coords, note, sort)
where not exists (select 1 from public.machines);

-- ---------- 2. 群务选举 ----------
-- 每月 1 日换选，名单由管理员在后台贴。
-- 老名单不删：把 term 填成「2026-11」这种，前台只显示当期（term 为空或等于本月）的那批。

create table if not exists public.election_seats (
  id uuid primary key default gen_random_uuid(),
  seat text not null,                        -- 职务，例如「镇长」「建筑主管」
  name text,                                 -- 获选人；留空 = 这个位置还空着（前台显示「待定」）
  note text,                                 -- 职责 / 备注
  term text,                                 -- 任期；留空 = 当期，长期有效
  sort int not null default 0,
  status text not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 老库里 name 是 not null，补一下，允许先占位
alter table public.election_seats alter column name drop not null;

drop trigger if exists election_touch on public.election_seats;
create trigger election_touch before update on public.election_seats
  for each row execute function public.touch_updated_at();

alter table public.election_seats enable row level security;

drop policy if exists election_read_published on public.election_seats;
create policy election_read_published on public.election_seats
  for select using (status = 'published');

drop policy if exists election_write_admin on public.election_seats;
create policy election_write_admin on public.election_seats
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.election_seats to anon;
grant select, insert, update, delete on public.election_seats to authenticated;

-- 首次插入：先占好七个位置，名字留空，前台显示「待定」
-- 只在表为空时灌，之后你在后台填名字不会被覆盖
insert into public.election_seats (seat, name, sort)
select v.seat, v.name, v.sort
from (values
  ('镇长',     null::text, 10),
  ('建筑主管', null,       20),
  ('建筑大副', null,       30),
  ('生电主管', null,       40),
  ('生电大副', null,       50),
  ('后勤主管', null,       60),
  ('后勤大副', null,       70)
) as v(seat, name, sort)
where not exists (select 1 from public.election_seats);

-- ---------- 3. 两个新页面的文案 ----------
-- 没有这两行的话，后台「站点文案」里改了也存不进去（update 打在不存在的行上）。

insert into public.settings (key, value, note) values
  ('machines', '{
    "kicker": "MACHINES",
    "title": "机器坐标",
    "lede": "常用的机器都在这儿。坐标点一下就能复制，粘到游戏里直接传送。",
    "note": "机器是大家共用的，用完把箱子清一下，别把别人的东西揣走。"
  }'::jsonb, '机器坐标页：首屏与提示'),
  ('election', '{
    "title": "群务选举",
    "lede": "每个月重新选一次，谁在什么位置、负责什么，都写在这一段。",
    "rule": "每月 1 日重新选举，名单当天更新。",
    "empty": "每月 1 日换选，名单由管理员在后台「群务选举」里更新。"
  }'::jsonb, '成员页 · 群务选举段落')
on conflict (key) do nothing;

-- ---------- 做完检查 ----------
-- select name, coords, sort from public.machines where status = 'published' order by sort;
-- select seat, name, term from public.election_seats where status = 'published' order by sort;
