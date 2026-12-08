-- ============================================================
-- 白鹭洲 · 三期：帖子详情 / 历史图片 / 头像 / 报名表
-- 在 schema.sql、phase2.sql 之后执行。可以整段重复执行。
--
-- 这一版解决四件事：
--   1. 帖子浏览量能真的加上去（RPC，匿名可调，只加不读）
--   2. 历史时间线能放图
--   3. 账号能改头像；别人的昵称/头像前台读得到（只暴露三个字段）
--   4. 加入页的报名表能收（匿名可投，只有管理员能看）
-- ============================================================

-- ---------- 1. 帖子浏览量 ----------
-- 匿名用户没有 posts 的写权限，所以用 security definer 函数代劳。
-- 只允许给「已发布」的帖子 +1，且函数不返回任何数据，不能被拿来刷。

create or replace function public.bump_post_view(p_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.posts
     set views = views + 1
   where id = p_id
     and status = 'published';
end;
$$;

grant execute on function public.bump_post_view(uuid) to anon, authenticated;

-- ---------- 2. 历史时间线：图片 ----------
-- image_url 为空就是老样子的纯文字条目。

alter table public.history_items add column if not exists image_url text;

comment on column public.history_items.image_url is
  '历史条目的配图。填了前台会出现缩略图，点开是全屏观览。';

-- ---------- 3. 头像 + 公开资料 ----------
-- profiles 只让本人读写，别人连昵称都读不到。
-- 社区里要显示作者头像，所以开一个只含三个字段的视图。
-- 视图属主是建表的角色，不受 profiles 的 RLS 限制，
-- 但它只 select 这三列，invited 这类状态不会被带出去。

alter table public.profiles add column if not exists avatar_url text;

comment on column public.profiles.avatar_url is
  '用户头像地址。留空则拿昵称第一个字。';

create or replace view public.public_profiles as
  select id, nickname, avatar_url
  from public.profiles;

grant select on public.public_profiles to anon, authenticated;

-- ---------- 4. 加入报名 ----------
-- 想加入的人还没账号，所以这张表允许匿名 insert（只 insert，读不到）。
-- 管理员能看能改；普通登录用户同样只能写不能读。

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  mc_id text,
  contact text,
  about text,
  kind text not null default 'join',        -- join 报名 / other 其他
  status text not null default 'open',      -- open 待处理 / doing 沟通中 / done 已处理
  note text,                                -- 管理员备注
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists applications_touch on public.applications;
create trigger applications_touch before update on public.applications
  for each row execute function public.touch_updated_at();

alter table public.applications enable row level security;

-- 本表不设 select 策略给普通人：RLS 开着又没有 select 策略，就谁都读不到
drop policy if exists applications_admin_all on public.applications;
create policy applications_admin_all on public.applications
  for all using (public.is_admin()) with check (public.is_admin());

-- 匿名也能投；只能新建，且只能是「待处理」，长度也卡一下，别让机器人灌库
drop policy if exists applications_insert_any on public.applications;
create policy applications_insert_any on public.applications
  for insert to anon, authenticated
  with check (
    status = 'open'
    and length(name) between 1 and 40
    and length(coalesce(about, '')) <= 2000
    and length(coalesce(contact, '')) <= 200
    and length(coalesce(mc_id, '')) <= 40
  );

grant insert on public.applications to anon;
grant select, insert, update, delete on public.applications to authenticated;

-- ---------- 5. 评论也要能带作者头像 ----------
-- comments 早就有 user_id，前台用 public_profiles 对一下就行，不用改表。

-- ---------- 6. 加入页文案：换成「填表」的说法 ----------
-- 报名卡以前写的是「点下面按钮进群」，现在页面上是真的表单了。
-- 新文案用新键（form_desc / notes），网页里已有兜底，没跑这段也不会显示错话。

update public.settings
   set value = value || jsonb_build_object(
         'form_desc',
         '填一份很短的报名表：你是谁、会什么、想做什么。五分钟能填完，不用写小作文。填完我们会主动找你。',
         'notes',
         '["一般 3 天内回复","不看作品完成度","长期开放"]'::jsonb
       )
 where key = 'join'
   and not (value ? 'form_desc');

-- ---------- 做完检查 ----------
-- select * from public.public_profiles limit 5;
-- select id, title, views from public.posts order by views desc limit 5;
-- select id, name, status, created_at from public.applications order by created_at desc limit 10;
-- select column_name from information_schema.columns
--  where table_name = 'history_items' and column_name = 'image_url';
-- select value from public.settings where key = 'join';
