-- ============================================================
-- 白鹭洲 · 投影收藏 + 投影房间
-- 在 phase13 之后执行，可重复执行。
--
-- 设计要点：
--   · 收藏是「每个人自己的小本子」：只能读写自己那一份，投影删除后自动清掉
--   · 房间有一个主持人（房主），其他人登录后可以加入、投票、跟着看
--   · 房间里的展品来自投影库，房主可以加/删/切换正在展示的那一个
--   · 每人每个展品只能投一票，再点一次就是取消
--   · 开放房间所有人可见；关闭后只有房主还能看到
--   · 表加入 supabase_realtime 发布，前台优先走实时订阅，轮询兜底
-- ============================================================

-- ---------- 1. 收藏 ----------

create table if not exists public.projection_favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  projection_id uuid not null references public.projections (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, projection_id)
);

create index if not exists projection_favorites_user_idx
  on public.projection_favorites (user_id, created_at desc);

alter table public.projection_favorites enable row level security;

revoke all on public.projection_favorites from anon, authenticated;
grant select, insert, delete on public.projection_favorites to authenticated;

drop policy if exists projection_favorites_read_own on public.projection_favorites;
create policy projection_favorites_read_own on public.projection_favorites
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists projection_favorites_insert_own on public.projection_favorites;
create policy projection_favorites_insert_own on public.projection_favorites
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists projection_favorites_delete_own on public.projection_favorites;
create policy projection_favorites_delete_own on public.projection_favorites
  for delete to authenticated
  using (user_id = auth.uid());

-- ---------- 2. 房间 ----------

create table if not exists public.projection_rooms (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  host_id uuid not null references auth.users (id) on delete cascade,
  host_name text,
  status text not null default 'open',          -- open 开放 / closed 已关闭
  active_item_id uuid,                          -- 正在展示的展品，外键在下面补
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projection_rooms_title_check check (char_length(title) between 1 and 30),
  constraint projection_rooms_status_check check (status in ('open', 'closed'))
);

create index if not exists projection_rooms_open_idx
  on public.projection_rooms (status, created_at desc);

drop trigger if exists projection_rooms_touch on public.projection_rooms;
create trigger projection_rooms_touch before update on public.projection_rooms
  for each row execute function public.touch_updated_at();

create table if not exists public.projection_room_items (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.projection_rooms (id) on delete cascade,
  projection_id uuid not null references public.projections (id) on delete cascade,
  position int not null default 0,
  added_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (room_id, projection_id)
);

create index if not exists projection_room_items_room_idx
  on public.projection_room_items (room_id, position, created_at);

-- 正在展示的展品被移除时，房间自动回到「没有在展示」
do $$
begin
  alter table public.projection_rooms
    add constraint projection_rooms_active_item_fk
    foreign key (active_item_id) references public.projection_room_items (id)
    on delete set null;
exception
  when duplicate_object then null;
end $$;

create table if not exists public.projection_room_members (
  room_id uuid not null references public.projection_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  display_name text,
  role text not null default 'guest',            -- host 主持人 / guest 观众
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  constraint projection_room_members_role_check check (role in ('host', 'guest'))
);

create table if not exists public.projection_room_votes (
  room_id uuid not null references public.projection_rooms (id) on delete cascade,
  item_id uuid not null references public.projection_room_items (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (item_id, user_id)
);

create index if not exists projection_room_votes_room_idx
  on public.projection_room_votes (room_id);

-- ---------- 3. 房间触发器 ----------
-- 房主名字不让前端随便填；新房间一律是开放状态。

create or replace function public.projection_rooms_prepare()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n text;
begin
  new.title := left(btrim(coalesce(new.title, '')), 30);
  if new.title = '' then raise exception 'room-title-empty'; end if;
  new.status := 'open';
  new.active_item_id := null;

  select nickname into n from public.profiles where id = new.host_id;
  new.host_name := coalesce(nullif(n, ''), '岛民');
  return new;
end;
$$;

drop trigger if exists projection_rooms_prepare on public.projection_rooms;
create trigger projection_rooms_prepare before insert on public.projection_rooms
  for each row execute function public.projection_rooms_prepare();

-- 开房的人自动成为主持人成员
create or replace function public.projection_rooms_add_host()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.projection_room_members (room_id, user_id, display_name, role)
  values (new.id, new.host_id, coalesce(new.host_name, '岛民'), 'host')
  on conflict (room_id, user_id) do update set role = 'host', display_name = excluded.display_name;
  return new;
end;
$$;

drop trigger if exists projection_rooms_add_host on public.projection_rooms;
create trigger projection_rooms_add_host after insert on public.projection_rooms
  for each row execute function public.projection_rooms_add_host();

-- 一个房间最多放 12 个展品，够投票用又不会把关房的人累死
create or replace function public.projection_room_items_prepare()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  c int;
begin
  select count(*) into c from public.projection_room_items where room_id = new.room_id;
  if c >= 12 then raise exception 'room-items-limit'; end if;
  new.added_by := coalesce(new.added_by, auth.uid());
  return new;
end;
$$;

drop trigger if exists projection_room_items_prepare on public.projection_room_items;
create trigger projection_room_items_prepare before insert on public.projection_room_items
  for each row execute function public.projection_room_items_prepare();

-- ---------- 4. 权限 ----------

alter table public.projection_rooms enable row level security;
alter table public.projection_room_items enable row level security;
alter table public.projection_room_members enable row level security;
alter table public.projection_room_votes enable row level security;

revoke all on public.projection_rooms from anon, authenticated;
revoke all on public.projection_room_items from anon, authenticated;
revoke all on public.projection_room_members from anon, authenticated;
revoke all on public.projection_room_votes from anon, authenticated;

grant select on public.projection_rooms to anon, authenticated;
grant insert (title, host_id) on public.projection_rooms to authenticated;
grant update (title, status, active_item_id) on public.projection_rooms to authenticated;
grant delete on public.projection_rooms to authenticated;

grant select on public.projection_room_items to anon, authenticated;
grant insert (room_id, projection_id, position, added_by) on public.projection_room_items to authenticated;
grant update (position) on public.projection_room_items to authenticated;
grant delete on public.projection_room_items to authenticated;

grant select on public.projection_room_members to anon, authenticated;
grant insert (room_id, user_id, display_name) on public.projection_room_members to authenticated;
grant delete on public.projection_room_members to authenticated;

grant select on public.projection_room_votes to anon, authenticated;
grant insert (room_id, item_id, user_id) on public.projection_room_votes to authenticated;
grant delete on public.projection_room_votes to authenticated;

-- 房间：开放的所有人可见，关闭的只有房主自己看得到
drop policy if exists projection_rooms_read on public.projection_rooms;
create policy projection_rooms_read on public.projection_rooms
  for select to anon, authenticated
  using (status = 'open' or host_id = auth.uid());

drop policy if exists projection_rooms_insert_host on public.projection_rooms;
create policy projection_rooms_insert_host on public.projection_rooms
  for insert to authenticated
  with check (host_id = auth.uid());

drop policy if exists projection_rooms_update_host on public.projection_rooms;
create policy projection_rooms_update_host on public.projection_rooms
  for update to authenticated
  using (host_id = auth.uid())
  with check (host_id = auth.uid());

drop policy if exists projection_rooms_delete_host on public.projection_rooms;
create policy projection_rooms_delete_host on public.projection_rooms
  for delete to authenticated
  using (host_id = auth.uid() or public.is_admin());

-- 展品：房间开放时公开可读
drop policy if exists projection_room_items_read on public.projection_room_items;
create policy projection_room_items_read on public.projection_room_items
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and (r.status = 'open' or r.host_id = auth.uid())
    )
  );

drop policy if exists projection_room_items_insert_host on public.projection_room_items;
create policy projection_room_items_insert_host on public.projection_room_items
  for insert to authenticated
  with check (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and r.host_id = auth.uid() and r.status = 'open'
    )
  );

drop policy if exists projection_room_items_update_host on public.projection_room_items;
create policy projection_room_items_update_host on public.projection_room_items
  for update to authenticated
  using (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and r.host_id = auth.uid()
    )
  );

drop policy if exists projection_room_items_delete_host on public.projection_room_items;
create policy projection_room_items_delete_host on public.projection_room_items
  for delete to authenticated
  using (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and r.host_id = auth.uid()
    )
  );

-- 成员：开放房间的名单公开，自己加入 / 退出，房主可以请人出去
drop policy if exists projection_room_members_read on public.projection_room_members;
create policy projection_room_members_read on public.projection_room_members
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and (r.status = 'open' or r.host_id = auth.uid())
    )
  );

drop policy if exists projection_room_members_insert_self on public.projection_room_members;
create policy projection_room_members_insert_self on public.projection_room_members
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and role = 'guest'
    and exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and r.status = 'open'
    )
  );

drop policy if exists projection_room_members_delete_self on public.projection_room_members;
create policy projection_room_members_delete_self on public.projection_room_members
  for delete to authenticated
  using (
    user_id = auth.uid()
    or exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and r.host_id = auth.uid()
    )
  );

-- 投票：房间里的人才能投，一人一票，再点取消
drop policy if exists projection_room_votes_read on public.projection_room_votes;
create policy projection_room_votes_read on public.projection_room_votes
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.projection_rooms r
      where r.id = room_id and (r.status = 'open' or r.host_id = auth.uid())
    )
  );

drop policy if exists projection_room_votes_insert_member on public.projection_room_votes;
create policy projection_room_votes_insert_member on public.projection_room_votes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.projection_room_members m
      where m.room_id = room_id and m.user_id = auth.uid()
    )
    and exists (
      select 1 from public.projection_room_items i
      where i.id = item_id and i.room_id = room_id
    )
  );

drop policy if exists projection_room_votes_delete_own on public.projection_room_votes;
create policy projection_room_votes_delete_own on public.projection_room_votes
  for delete to authenticated
  using (user_id = auth.uid());

-- ---------- 5. 实时订阅 ----------
-- 前台用 postgres_changes 跟着房间变化；重复执行时忽略「已在发布里」的报错。

do $$
begin
  alter publication supabase_realtime add table public.projection_rooms;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.projection_room_items;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.projection_room_votes;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.projection_room_members;
exception
  when duplicate_object then null;
  when undefined_object then null;
end $$;

-- ---------- 做完检查 ----------
-- select id, title, host_name, status, active_item_id, created_at
--   from public.projection_rooms order by created_at desc limit 20;
-- select room_id, count(*) as items from public.projection_room_items group by room_id;
-- select item_id, count(*) as votes from public.projection_room_votes group by item_id;
-- select projection_id, created_at from public.projection_favorites order by created_at desc limit 20;
