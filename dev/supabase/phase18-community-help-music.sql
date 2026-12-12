-- ============================================================
-- phase18 · 树洞 / 草稿定时 / 互链 · 求助工单 · 音乐房间
-- 前置：phase17
-- 在 Supabase SQL Editor 里整段执行，重复执行无害。
--
-- 三块内容：
--   1. 社区：匿名（树洞）、草稿与定时发布、帖子与作品/投影互链
--   2. 求助站：工单号、优先级、处理时间线、结单评价
--   3. 音乐站：多人房间，主持人推流、成员跟随
--
-- 前端都对缺列做了降级：这段没跑，页面照常能用，只是没有这些功能。
-- ============================================================

-- ============================================================
-- 一、社区
-- ============================================================

-- ---------- 1. 帖子新字段 ----------

-- 匿名：帖子照常存作者 id（便于自己管理、后台追溯），
-- 但前端不展示作者，列表和详情都显示「树洞」。
alter table public.posts add column if not exists is_anonymous boolean not null default false;

-- 定时发布：publish_at 为空表示「发布时立刻」，否则到点才对外可见。
-- 状态用 scheduled 表示排队中，靠下面的 publish_due_posts() 翻牌。
alter table public.posts add column if not exists publish_at timestamptz;

-- 互链：link_kind 是目标类型，link_ref 是目标标识（id 或 slug）。
-- link_title 存一份标题快照，列表渲染不用再回表查。
alter table public.posts add column if not exists link_kind text;
alter table public.posts add column if not exists link_ref text;
alter table public.posts add column if not exists link_title text;

create index if not exists posts_link_idx
  on public.posts (link_kind, link_ref)
  where link_kind is not null;

create index if not exists posts_publish_at_idx
  on public.posts (status, publish_at)
  where status = 'scheduled';

-- ---------- 2. 谁能写 ----------

-- 成员可以：待审（pending）、草稿（draft）、定时（scheduled）。
-- 树洞同样走这条，匿名只影响展示，不影响归属。
drop policy if exists posts_insert_member on public.posts;
create policy posts_insert_member on public.posts
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and public.is_member()
    and status in ('pending', 'draft', 'scheduled')
  );

-- 自己的草稿 / 定时 / 待审都能改；已经过审发布的不能再改回未发布。
drop policy if exists posts_update_own on public.posts;
create policy posts_update_own on public.posts
  for update to authenticated
  using (
    author_id = auth.uid()
    and status in ('pending', 'draft', 'scheduled')
  )
  with check (
    author_id = auth.uid()
    and status in ('pending', 'draft', 'scheduled')
  );

-- ---------- 3. 对外可见：已发布 + 到点的定时 ----------

drop policy if exists posts_read_published on public.posts;
create policy posts_read_published on public.posts
  for select
  using (
    status = 'published'
    or (status = 'scheduled' and publish_at is not null and publish_at <= now())
  );

-- ---------- 4. 到点翻牌 ----------
-- 没有 pg_cron 也能用：前端每次打开社区页顺手调一次，
-- 到点的定时帖就变成已发布。幂等，调用多少次都一样。
create or replace function public.publish_due_posts()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  update public.posts
     set status = 'published'
   where status = 'scheduled'
     and publish_at is not null
     and publish_at <= now();
  get diagnostics n = row_count;
  return n;
end;
$$;

grant execute on function public.publish_due_posts() to anon, authenticated;

-- ============================================================
-- 二、求助站工单化
-- ============================================================

-- ---------- 1. 工单号 / 优先级 / 评价 ----------
alter table public.help_requests add column if not exists ticket_no text;
alter table public.help_requests add column if not exists priority smallint not null default 2;
alter table public.help_requests add column if not exists rating smallint;
alter table public.help_requests add column if not exists rating_note text;
alter table public.help_requests add column if not exists rated_at timestamptz;

-- 优先级 1 低 / 2 普通 / 3 高 / 4 紧急；和 urgency 并存，
-- urgency 是求助人自己填的，priority 是处理方（认领人/管理员）排的。
alter table public.help_requests
  drop constraint if exists help_priority_check;
alter table public.help_requests
  add constraint help_priority_check check (priority between 1 and 4);

alter table public.help_requests
  drop constraint if exists help_rating_check;
alter table public.help_requests
  add constraint help_rating_check check (rating is null or rating between 1 and 5);

create unique index if not exists help_requests_ticket_no_idx
  on public.help_requests (ticket_no)
  where ticket_no is not null;

-- 工单号：HR-年月日-四位流水。全局一条序列，永不重复。
create sequence if not exists public.help_ticket_seq;

create or replace function public.help_ticket_no()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.ticket_no is null or btrim(new.ticket_no) = '' then
    new.ticket_no := 'HR-'
      || to_char(now() at time zone 'Asia/Shanghai', 'YYMMDD')
      || '-' || lpad(nextval('public.help_ticket_seq')::text, 4, '0');
  end if;
  return new;
end;
$$;

drop trigger if exists help_requests_ticket on public.help_requests;
create trigger help_requests_ticket before insert on public.help_requests
  for each row execute function public.help_ticket_no();

-- 老数据补号
update public.help_requests
   set ticket_no = 'HR-'
     || to_char(created_at at time zone 'Asia/Shanghai', 'YYMMDD')
     || '-' || lpad(nextval('public.help_ticket_seq')::text, 4, '0')
 where ticket_no is null;

-- ---------- 2. 列权限 ----------
-- phase10 把表权限收成了白名单，新列要单独补。
grant select (ticket_no, priority, rating, rating_note, rated_at)
  on public.help_requests to anon, authenticated;
grant update (priority) on public.help_requests to authenticated;

-- ---------- 3. 处理时间线 ----------
-- 谁在什么时候做了什么，全部落一行，详情页按时间倒序展示。
create table if not exists public.help_events (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.help_requests (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  actor_name text,
  kind text not null default 'note',    -- create / claim / status / rate / note
  note text,
  created_at timestamptz not null default now()
);

create index if not exists help_events_request_idx
  on public.help_events (request_id, created_at desc);

alter table public.help_events enable row level security;

revoke all on public.help_events from anon, authenticated;
grant select, insert on public.help_events to anon, authenticated;

drop policy if exists help_events_read on public.help_events;
create policy help_events_read on public.help_events
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.help_requests r
      where r.id = request_id and r.status in ('open', 'claimed', 'solved')
    )
    or public.is_admin()
  );

drop policy if exists help_events_insert on public.help_events;
create policy help_events_insert on public.help_events
  for insert to authenticated
  with check (
    actor_id = auth.uid()
    and public.is_member()
    and exists (
      select 1 from public.help_requests r
      where r.id = request_id
        and (r.user_id = auth.uid() or r.helper_id = auth.uid())
    )
  );

drop policy if exists help_events_admin on public.help_events;
create policy help_events_admin on public.help_events
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- 状态变化自动记一条，免得前端漏写
create or replace function public.help_log_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  who text;
begin
  if tg_op = 'INSERT' then
    insert into public.help_events (request_id, actor_id, actor_name, kind, note)
    values (new.id, new.user_id, new.author_name, 'create', '发起求助');
    return new;
  end if;

  if old.status is distinct from new.status then
    select coalesce(nullif(nickname, ''), '岛民') into who
      from public.profiles where id = auth.uid();

    insert into public.help_events (request_id, actor_id, actor_name, kind, note)
    values (
      new.id,
      auth.uid(),
      coalesce(who, new.helper_name, '系统'),
      'status',
      case new.status
        when 'claimed' then '被认领，开始处理'
        when 'solved' then '标记为已解决'
        when 'closed' then '求助已取消'
        else '状态更新为 ' || new.status
      end
    );
  end if;
  return new;
end;
$$;

drop trigger if exists help_requests_log on public.help_requests;
create trigger help_requests_log
  after insert or update of status on public.help_requests
  for each row execute function public.help_log_status();

-- ---------- 4. 结单评价 ----------
create or replace function public.help_rate(p_id uuid, p_rating smallint, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.help_requests;
begin
  if auth.uid() is null then raise exception 'not-authenticated'; end if;
  if p_rating is null or p_rating < 1 or p_rating > 5 then raise exception 'bad-rating'; end if;

  select * into r from public.help_requests where id = p_id for update;
  if not found then raise exception 'not-found'; end if;
  if r.user_id <> auth.uid() then raise exception 'not-owner'; end if;
  if r.status <> 'solved' then raise exception 'not-solved'; end if;
  if r.rating is not null then raise exception 'already-rated'; end if;

  update public.help_requests
     set rating = p_rating,
         rating_note = nullif(btrim(coalesce(p_note, '')), ''),
         rated_at = now()
   where id = p_id;

  insert into public.help_events (request_id, actor_id, actor_name, kind, note)
  values (p_id, auth.uid(), r.author_name, 'rate', '给了 ' || p_rating || ' 分');

  return jsonb_build_object('ok', true, 'rating', p_rating);
end;
$$;

grant execute on function public.help_rate(uuid, smallint, text) to authenticated;

-- ============================================================
-- 三、音乐站多人房间
-- ============================================================
-- 设计：
--   · 一个房间一行，主持人把自己的播放状态写在这里（曲目 / 是否在放 / 进度）
--   · 成员读这一行算出「现在应该放到哪」，再用 Realtime 接收主持人后续的改动
--   · 进度存 position_ms + updated_at，读取时加上流逝的时间，晚进来的人也能对上
-- ============================================================

create table if not exists public.music_rooms (
  id uuid primary key default gen_random_uuid(),
  host_id uuid not null references auth.users (id) on delete cascade,
  host_name text,
  name text not null,
  is_public boolean not null default true,
  track jsonb,                                  -- 当前曲目（normalizeTrack 之后的对象）
  queue jsonb not null default '[]'::jsonb,     -- 接下来要放的
  playing boolean not null default false,
  position_ms integer not null default 0,
  repeat_one boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  ended_at timestamptz
);

create index if not exists music_rooms_live_idx
  on public.music_rooms (created_at desc)
  where ended_at is null;

drop trigger if exists music_rooms_touch on public.music_rooms;
create trigger music_rooms_touch before update on public.music_rooms
  for each row execute function public.touch_updated_at();

create table if not exists public.music_room_members (
  room_id uuid not null references public.music_rooms (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text,
  joined_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists music_room_members_seen_idx
  on public.music_room_members (room_id, last_seen desc);

alter table public.music_rooms enable row level security;
alter table public.music_room_members enable row level security;

drop policy if exists music_rooms_read on public.music_rooms;
create policy music_rooms_read on public.music_rooms
  for select to anon, authenticated
  using (is_public or host_id = auth.uid() or public.is_admin());

drop policy if exists music_rooms_insert on public.music_rooms;
create policy music_rooms_insert on public.music_rooms
  for insert to authenticated
  with check (host_id = auth.uid() and public.is_member());

drop policy if exists music_rooms_update_host on public.music_rooms;
create policy music_rooms_update_host on public.music_rooms
  for update to authenticated
  using (host_id = auth.uid() or public.is_admin())
  with check (host_id = auth.uid() or public.is_admin());

drop policy if exists music_rooms_delete_host on public.music_rooms;
create policy music_rooms_delete_host on public.music_rooms
  for delete to authenticated
  using (host_id = auth.uid() or public.is_admin());

drop policy if exists music_room_members_read on public.music_room_members;
create policy music_room_members_read on public.music_room_members
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.music_rooms r
      where r.id = room_id and (r.is_public or r.host_id = auth.uid() or public.is_admin())
    )
  );

drop policy if exists music_room_members_self on public.music_room_members;
create policy music_room_members_self on public.music_room_members
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());

drop policy if exists music_room_members_update_self on public.music_room_members;
create policy music_room_members_update_self on public.music_room_members
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists music_room_members_leave on public.music_room_members;
create policy music_room_members_leave on public.music_room_members
  for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

-- 主持人名统一从资料卡取，前端填不了假的
create or replace function public.music_rooms_stamp_host()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n text;
begin
  select nickname into n from public.profiles where id = new.host_id;
  new.host_name := coalesce(nullif(n, ''), '岛民');
  return new;
end;
$$;

drop trigger if exists music_rooms_stamp on public.music_rooms;
create trigger music_rooms_stamp before insert on public.music_rooms
  for each row execute function public.music_rooms_stamp_host();

-- Realtime：房间状态和成员变化都要推
do $$
begin
  begin
    alter publication supabase_realtime add table public.music_rooms;
  exception when duplicate_object then null;
  end;
  begin
    alter publication supabase_realtime add table public.music_room_members;
  exception when duplicate_object then null;
  end;
end;
$$;

-- 执行完可以自查：
-- select id, title, status, is_anonymous, publish_at from public.posts order by created_at desc limit 10;
-- select ticket_no, title, status, priority, rating from public.help_requests order by created_at desc limit 10;
-- select * from public.help_events order by created_at desc limit 10;
-- select id, name, host_name, playing, position_ms from public.music_rooms limit 5;
