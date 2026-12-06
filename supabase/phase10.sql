-- ============================================================
-- 白鹭洲 · 副站「求助站」
-- 在 schema.sql / phase2.sql 之后执行，可重复执行。
--
-- 设计要点：
--   · 公开求助对所有人可读，但联系方式单独收起来，只有发起人、
--     认领人、管理员能通过 RPC 取到
--   · 只有已激活成员能发出求助；认领、解决、取消全部走 RPC，
--     前端不能直接改表，状态流转在数据库里兜底
--   · 已解决（solved）的求助会留在公开列表里，取消（closed）的隐藏
-- ============================================================

-- ---------- 1. 求助表 ----------

create table if not exists public.help_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  author_name text,
  title text not null,
  body text not null,
  category text not null default 'other',      -- build 建筑 / tech 生电 / mod 模组 / supply 备货 / other 其他
  urgency text not null default 'normal',      -- low 不急 / normal 正常 / high 急
  reward text,
  location text,
  contact text,
  status text not null default 'open',         -- open 等待认领 / claimed 处理中 / solved 已解决 / closed 已取消
  helper_id uuid references auth.users (id) on delete set null,
  helper_name text,
  claimed_at timestamptz,
  solved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint help_category_check check (category in ('build', 'tech', 'mod', 'supply', 'other')),
  constraint help_urgency_check check (urgency in ('low', 'normal', 'high')),
  constraint help_status_check check (status in ('open', 'claimed', 'solved', 'closed'))
);

create index if not exists help_requests_status_idx
  on public.help_requests (status, created_at desc);

create index if not exists help_requests_user_idx
  on public.help_requests (user_id, created_at desc);

drop trigger if exists help_requests_touch on public.help_requests;
create trigger help_requests_touch before update on public.help_requests
  for each row execute function public.touch_updated_at();

-- 作者名不让前端随便填，统一从资料卡里取
create or replace function public.help_stamp_author()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n text;
begin
  new.status := 'open';
  new.helper_id := null;
  new.helper_name := null;
  new.claimed_at := null;
  new.solved_at := null;
  select nickname into n from public.profiles where id = new.user_id;
  new.author_name := coalesce(nullif(n, ''), '岛民');
  return new;
end;
$$;

drop trigger if exists help_requests_stamp on public.help_requests;
create trigger help_requests_stamp before insert on public.help_requests
  for each row execute function public.help_stamp_author();

-- 私密工单复用 phase2 的 tickets 表；补一条 update 授权，
-- 让管理员以后可以在后台更新 status / reply（实际写入仍由 RLS 限制为 is_admin）
grant update on public.tickets to authenticated;

-- ---------- 2. 权限 ----------

alter table public.help_requests enable row level security;

-- 默认权限先全部收回，再按列发放：contact 永远不出现在 REST 的 select 里
revoke all on public.help_requests from anon, authenticated;

grant select (
  id, user_id, author_name, title, body, category, urgency, reward,
  location, status, helper_id, helper_name, claimed_at, solved_at,
  created_at, updated_at
) on public.help_requests to anon, authenticated;

grant insert (
  user_id, title, body, category, urgency, reward, location, contact
) on public.help_requests to authenticated;

-- 直接 update / delete 只给管理员策略用；普通用户走 RPC
grant update (
  title, body, category, urgency, reward, location,
  status, helper_id, helper_name, claimed_at, solved_at
) on public.help_requests to authenticated;
grant delete on public.help_requests to authenticated;

drop policy if exists help_read_public on public.help_requests;
create policy help_read_public on public.help_requests
  for select to anon, authenticated
  using (status in ('open', 'claimed', 'solved'));

drop policy if exists help_read_mine on public.help_requests;
create policy help_read_mine on public.help_requests
  for select to authenticated
  using (user_id = auth.uid() or helper_id = auth.uid());

drop policy if exists help_insert_member on public.help_requests;
create policy help_insert_member on public.help_requests
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists help_admin_all on public.help_requests;
create policy help_admin_all on public.help_requests
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------- 3. 状态流转 RPC ----------

-- 认领：把开放中的求助接到自己名下，并把联系方式回给认领人
create or replace function public.help_claim(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.help_requests;
  n text;
begin
  if auth.uid() is null then raise exception 'not-authenticated'; end if;
  if not public.is_member() then raise exception 'not-member'; end if;

  select * into r from public.help_requests where id = p_id for update;
  if not found then raise exception 'not-found'; end if;
  if r.user_id = auth.uid() then raise exception 'own-request'; end if;
  if r.status <> 'open' then raise exception 'not-open'; end if;

  select nickname into n from public.profiles where id = auth.uid();

  update public.help_requests
     set status = 'claimed',
         helper_id = auth.uid(),
         helper_name = coalesce(nullif(n, ''), '岛民'),
         claimed_at = now(),
         updated_at = now()
   where id = p_id;

  return jsonb_build_object('ok', true, 'contact', r.contact);
end;
$$;

-- 解决：发起人、认领人或管理员可以标记完成
create or replace function public.help_resolve(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.help_requests;
begin
  if auth.uid() is null then raise exception 'not-authenticated'; end if;

  select * into r from public.help_requests where id = p_id for update;
  if not found then raise exception 'not-found'; end if;
  if not (r.user_id = auth.uid() or r.helper_id = auth.uid() or public.is_admin()) then
    raise exception 'forbidden';
  end if;
  if r.status = 'solved' then return true; end if;
  if r.status not in ('open', 'claimed') then raise exception 'not-open'; end if;

  update public.help_requests
     set status = 'solved',
         solved_at = now(),
         updated_at = now()
   where id = p_id;

  return true;
end;
$$;

-- 取消：只有发起人（或管理员）能撤回自己的求助
create or replace function public.help_cancel(p_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.help_requests;
begin
  if auth.uid() is null then raise exception 'not-authenticated'; end if;

  select * into r from public.help_requests where id = p_id for update;
  if not found then raise exception 'not-found'; end if;
  if not (r.user_id = auth.uid() or public.is_admin()) then
    raise exception 'forbidden';
  end if;
  if r.status not in ('open', 'claimed') then raise exception 'not-open'; end if;

  update public.help_requests
     set status = 'closed',
         updated_at = now()
   where id = p_id;

  return true;
end;
$$;

-- 联系方式：仅发起人、认领人、管理员可见
create or replace function public.help_contact(p_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.help_requests;
begin
  if auth.uid() is null then return null; end if;

  select * into r from public.help_requests where id = p_id;
  if not found then return null; end if;
  if not (r.user_id = auth.uid() or r.helper_id = auth.uid() or public.is_admin()) then
    return null;
  end if;

  return r.contact;
end;
$$;

revoke all on function public.help_claim(uuid) from public, anon;
revoke all on function public.help_resolve(uuid) from public, anon;
revoke all on function public.help_cancel(uuid) from public, anon;
revoke all on function public.help_contact(uuid) from public, anon;

grant execute on function public.help_claim(uuid) to authenticated;
grant execute on function public.help_resolve(uuid) to authenticated;
grant execute on function public.help_cancel(uuid) to authenticated;
grant execute on function public.help_contact(uuid) to authenticated;

-- ---------- 做完检查 ----------
-- select id, title, category, urgency, status from public.help_requests order by created_at desc limit 10;
-- select proname from pg_proc where proname like 'help_%';
