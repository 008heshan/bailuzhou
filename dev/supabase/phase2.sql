-- ============================================================
-- 白鹭洲 · 二期：普通用户与互动
-- 在 schema.sql、seed.sql 之后执行。可重复执行。
--
-- 设计要点：
--   · 注册后账号是「未激活」，必须兑换邀请码才能点赞/投稿/评论
--   · 这条规则写在数据库里（is_member()），前端绕不过
--   · 用户只能改自己的数据：RLS 全部带 auth.uid() = 本人
--   · 投稿进 status='pending'，管理员审核后才 published
-- ============================================================

-- ---------- 1. 用户资料 ----------

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nickname text,
  invited boolean not null default false,   -- 兑换过邀请码
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

drop policy if exists profiles_read_self on public.profiles;
create policy profiles_read_self on public.profiles
  for select using (id = auth.uid());

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());

grant select, update on public.profiles to authenticated;

-- 注册时自动建档（auth.users 插入后触发）
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, nickname)
  values (
    new.id,
    coalesce(nullif(new.raw_user_meta_data ->> 'nickname', ''), split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 当前用户是不是「已激活成员」
create or replace function public.is_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.profiles where id = auth.uid() and invited);
$$;

-- ---------- 2. 邀请码 ----------

create table if not exists public.invite_codes (
  code text primary key,
  note text,
  max_uses int not null default 20,
  used int not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.invite_codes enable row level security;

-- 任何普通用户都读不到邀请码表，只有管理员能看能改
drop policy if exists invite_admin on public.invite_codes;
create policy invite_admin on public.invite_codes
  for all using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.invite_codes to authenticated;

-- 兑换邀请码：security definer，绕过 RLS 检查码是否有效
create or replace function public.redeem_invite(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare hit boolean;
begin
  if auth.uid() is null then
    return false;
  end if;

  update public.invite_codes
     set used = used + 1
   where code = p_code
     and active
     and used < max_uses
     and (expires_at is null or expires_at > now())
  returning true into hit;

  if hit is null then
    return false;
  end if;

  update public.profiles set invited = true where id = auth.uid();
  return true;
end;
$$;

grant execute on function public.redeem_invite(text) to authenticated;

-- 先放一个能用的码，之后在后台改
insert into public.invite_codes (code, note, max_uses)
values ('BAILUZHOU-2026', '首发码，可改', 20)
on conflict (code) do nothing;

-- ---------- 3. 点赞 ----------

create table if not exists public.likes (
  user_id uuid not null references auth.users (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, post_id)
);

alter table public.likes enable row level security;

drop policy if exists likes_read_all on public.likes;
create policy likes_read_all on public.likes for select using (true);

drop policy if exists likes_insert_member on public.likes;
create policy likes_insert_member on public.likes
  for insert with check (user_id = auth.uid() and public.is_member());

drop policy if exists likes_delete_own on public.likes;
create policy likes_delete_own on public.likes
  for delete using (user_id = auth.uid());

grant select on public.likes to anon;
grant select, insert, delete on public.likes to authenticated;

-- 点赞数跟着增减（security definer，绕开 posts 的写权限限制）
create or replace function public.sync_like_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.posts set likes = likes + 1 where id = new.post_id;
    return new;
  else
    update public.posts set likes = greatest(likes - 1, 0) where id = old.post_id;
    return old;
  end if;
end;
$$;

drop trigger if exists likes_count on public.likes;
create trigger likes_count
  after insert or delete on public.likes
  for each row execute function public.sync_like_count();

-- ---------- 4. 投稿（复用 posts，多一个作者字段） ----------

alter table public.posts add column if not exists author_id uuid
  references auth.users (id) on delete set null;

-- 成员可以投，但只能进「待审」，不能自己发布
drop policy if exists posts_insert_member on public.posts;
create policy posts_insert_member on public.posts
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_member()
    and status = 'pending'
  );

-- 只能改自己那条，且只能改「待审」状态的，改不回已发布
drop policy if exists posts_update_own on public.posts;
create policy posts_update_own on public.posts
  for update to authenticated
  using (author_id = auth.uid() and status = 'pending')
  with check (author_id = auth.uid() and status = 'pending');

drop policy if exists posts_delete_own on public.posts;
create policy posts_delete_own on public.posts
  for delete to authenticated
  using (author_id = auth.uid());

-- ---------- 5. 评论 ----------

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  author_name text,
  body text not null,
  status text not null default 'visible',   -- visible 正常 / hidden 被管理员隐藏
  created_at timestamptz not null default now()
);

alter table public.comments enable row level security;

drop policy if exists comments_read on public.comments;
create policy comments_read on public.comments
  for select using (status = 'visible' or user_id = auth.uid());

drop policy if exists comments_insert_member on public.comments;
create policy comments_insert_member on public.comments
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_member() and status = 'visible');

drop policy if exists comments_delete_own on public.comments;
create policy comments_delete_own on public.comments
  for delete to authenticated
  using (user_id = auth.uid());

grant select on public.comments to anon;
grant select, insert, delete on public.comments to authenticated;

-- 评论数跟着增减
create or replace function public.sync_comment_count()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' and new.status = 'visible' then
    update public.posts set comments = comments + 1 where id = new.post_id;
  elsif tg_op = 'DELETE' and old.status = 'visible' then
    update public.posts set comments = greatest(comments - 1, 0) where id = old.post_id;
  end if;
  return coalesce(new, old);
end;
$$;

drop trigger if exists comments_count on public.comments;
create trigger comments_count
  after insert or delete on public.comments
  for each row execute function public.sync_comment_count();

-- ---------- 6. 工单 ----------

create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text,
  kind text not null default 'help',        -- help 求助 / join 报名
  status text not null default 'open',      -- open 待处理 / doing 处理中 / done 已完成
  reply text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.tickets enable row level security;

drop policy if exists tickets_read_own on public.tickets;
create policy tickets_read_own on public.tickets
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists tickets_insert_own on public.tickets;
create policy tickets_insert_own on public.tickets
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_member() and status = 'open');

drop policy if exists tickets_write_admin on public.tickets;
create policy tickets_write_admin on public.tickets
  for all using (public.is_admin()) with check (public.is_admin());

grant select, insert on public.tickets to authenticated;

drop trigger if exists tickets_touch on public.tickets;
create trigger tickets_touch before update on public.tickets
  for each row execute function public.touch_updated_at();

-- ---------- 7. 投稿也进审核队列（管理员看 status='pending' 即可） ----------
-- 后台「社区帖子」列表里把状态切成草稿=待审，或直接在列表点状态胶囊审核。

-- 做完检查：
-- select count(*) from public.profiles;
-- select * from public.invite_codes;
