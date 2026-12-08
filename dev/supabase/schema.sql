-- ============================================================
-- 白鹭洲 · 数据库结构与权限
-- 在 Supabase 的 SQL Editor 里整段粘贴执行一次即可。
-- 可以重复执行：所有建表都带 if not exists，策略先删后建。
-- ============================================================

-- ---------- 0. 公共函数 ----------

-- 自动维护 updated_at
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- 1. 管理员名单 ----------
-- 登录用 Supabase Auth（邮箱 + 密码），这里只登记“谁是管理员”。
-- 新建管理员：去 Authentication → Users 建一个用户，再把 uuid 插进这张表。

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text,
  created_at timestamptz not null default now()
);

alter table public.admins enable row level security;

drop policy if exists admins_read_self on public.admins;
create policy admins_read_self on public.admins
  for select using (user_id = auth.uid());

-- 当前登录者是不是管理员。security definer 绕过 admins 自己的 RLS，
-- 否则策略里查 admins 会递归。必须建在 admins 表之后——
-- SQL 函数在创建时就会解析函数体，表不存在会报 42P01。
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

-- ---------- 2. 站点文案（键值对） ----------
-- 首页、页脚、关于页这类零散文案放这里，值用 jsonb 存，前台按 key 取。

create table if not exists public.settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  note text,
  updated_at timestamptz not null default now()
);

drop trigger if exists settings_touch on public.settings;
create trigger settings_touch before update on public.settings
  for each row execute function public.touch_updated_at();

alter table public.settings enable row level security;

drop policy if exists settings_read_all on public.settings;
create policy settings_read_all on public.settings for select using (true);

drop policy if exists settings_write_admin on public.settings;
create policy settings_write_admin on public.settings
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- 3. 文章 ----------
-- 原来博客那批长文。slug 用来生成 /blog/<slug>/ 或 /a/<slug> 地址。

create table if not exists public.articles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  kind text not null default 'note',          -- notice 公告 / retro 复盘 / method 方法 / note 随笔
  excerpt text,
  body text,                                   -- 正文，段落之间空一行
  author_name text,
  author_group text,
  read_minutes int,
  pinned boolean not null default false,
  status text not null default 'draft',        -- draft 草稿 / published 已发布
  published_on date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists articles_touch on public.articles;
create trigger articles_touch before update on public.articles
  for each row execute function public.touch_updated_at();

alter table public.articles enable row level security;

drop policy if exists articles_read_published on public.articles;
create policy articles_read_published on public.articles
  for select using (status = 'published');

drop policy if exists articles_write_admin on public.articles;
create policy articles_write_admin on public.articles
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- 4. 社区帖子 ----------

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  author_name text,
  author_group text,
  category text not null default 'daily',      -- daily 日常 / build 建筑 / land 景观 / explore 探索 / create 创作
  pinned boolean not null default false,
  cover_url text,
  status text not null default 'draft',
  likes int not null default 0,
  comments int not null default 0,
  views int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists posts_touch on public.posts;
create trigger posts_touch before update on public.posts
  for each row execute function public.touch_updated_at();

alter table public.posts enable row level security;

drop policy if exists posts_read_published on public.posts;
create policy posts_read_published on public.posts
  for select using (status = 'published');

drop policy if exists posts_write_admin on public.posts;
create policy posts_write_admin on public.posts
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- 5. 成员 ----------

create table if not exists public.members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  initial text,                                 -- 头像里的那个字
  group_name text,                              -- 设计组 / 施工组 / 运营组
  since text,                                   -- 加入时间，写成 2024.03 这种
  note text,
  avatar_url text,
  sort int not null default 0,
  status text not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists members_touch on public.members;
create trigger members_touch before update on public.members
  for each row execute function public.touch_updated_at();

alter table public.members enable row level security;

drop policy if exists members_read_published on public.members;
create policy members_read_published on public.members
  for select using (status = 'published');

drop policy if exists members_write_admin on public.members;
create policy members_write_admin on public.members
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- 6. 成果 ----------

create table if not exists public.works (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  category text not null default 'build',      -- build 建筑 / land 景观 / event 活动
  glyph text,                                   -- 封面上的那个大字
  description text,
  year text,
  cover_url text,
  link text,
  sort int not null default 0,
  status text not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists works_touch on public.works;
create trigger works_touch before update on public.works
  for each row execute function public.touch_updated_at();

alter table public.works enable row level security;

drop policy if exists works_read_published on public.works;
create policy works_read_published on public.works
  for select using (status = 'published');

drop policy if exists works_write_admin on public.works;
create policy works_write_admin on public.works
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- 7. 活动 ----------

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date text,                              -- 写成 12.28 或 2026.12.28
  place text,
  description text,
  sort int not null default 0,
  status text not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists events_touch on public.events;
create trigger events_touch before update on public.events
  for each row execute function public.touch_updated_at();

alter table public.events enable row level security;

drop policy if exists events_read_published on public.events;
create policy events_read_published on public.events
  for select using (status = 'published');

drop policy if exists events_write_admin on public.events;
create policy events_write_admin on public.events
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- 8. 历史 ----------

create table if not exists public.history_items (
  id uuid primary key default gen_random_uuid(),
  year text not null,
  title text not null,
  description text,
  sort int not null default 0,
  status text not null default 'published',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists history_touch on public.history_items;
create trigger history_touch before update on public.history_items
  for each row execute function public.touch_updated_at();

alter table public.history_items enable row level security;

drop policy if exists history_read_published on public.history_items;
create policy history_read_published on public.history_items
  for select using (status = 'published');

drop policy if exists history_write_admin on public.history_items;
create policy history_write_admin on public.history_items
  for all using (public.is_admin()) with check (public.is_admin());

-- ---------- 9. 站点文案初始值 ----------

insert into public.settings (key, value, note) values
  ('site', '{"name":"白鹭洲","tagline":"在方块之间，把想法盖成风景。","org":"服务器旗下的建筑与景观组织"}'::jsonb, '站点名与一句话介绍'),
  ('home', '{"kicker":"服务器旗下 · 建筑与景观组织","lead":"在方块之间，<br>把想法盖成风景。","body":"白鹭洲不是管理组，也不是服务器的官方部门。我们做建筑、景观与活动场景 —— 更像是被默认信任的一小撮人：服务器给一块地、一些权限，我们回给它能拿得出手的作品。"}'::jsonb, '首页首屏与开篇')
on conflict (key) do nothing;

-- ---------- 10. 表级授权 ----------
-- RLS 决定「能看/能改哪些行」，grant 决定「这张表能不能被访问」。
-- 两层都要有：没 grant 的话，前端会直接报 permission denied。
-- 建表时如果勾了 Grant API access automatically，这一段是重复的，但无害。

grant usage on schema public to anon, authenticated;

grant select on
  public.settings,
  public.articles,
  public.posts,
  public.members,
  public.works,
  public.events,
  public.history_items
to anon;

grant select, insert, update, delete on
  public.settings,
  public.articles,
  public.posts,
  public.members,
  public.works,
  public.events,
  public.history_items
to authenticated;

-- admins 表匿名一律不可见；登录用户也只能读到自己的那一行（由策略限制）
grant select on public.admins to authenticated;

-- ---------- 做完检查 ----------
-- select tablename, rowsecurity from pg_tables where schemaname = 'public' order by tablename;
