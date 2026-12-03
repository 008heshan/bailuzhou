-- ============================================================
-- 白鹭洲 · 九期：岛民系统
-- 在 phase8.sql 之后执行。可以整段重复执行。
--
-- 这一版补四件事，全部是「可选增强」：没跑这段，旧页面照常工作。
--   1. 个人邀请码：每个成员一枚自己的码，带得动朋友
--   2. 通知：点赞 / 评论 / 审核结果 / 活动提醒
--   3. 签到与活跃：连续天数、本周活跃榜、岛民名片
--   4. 活动报名：名额、候补、候补转正、日历提醒
--
-- 设计口径：
--   · 所有写操作走 security definer 函数，前端绕不过人数和身份限制
--   · 通知只给本人看，管理员可以读全部，方便排查
--   · 签到按北京时间算日期，和社区统计一个口径
-- ============================================================

-- ---------- 1. 资料补字段 ----------

alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists mc_id text;
alter table public.profiles add column if not exists invited_by uuid
  references auth.users (id) on delete set null;

comment on column public.profiles.bio is '名片上的一句话介绍。';
comment on column public.profiles.mc_id is '正版 ID，名片上用来取皮肤头像。';
comment on column public.profiles.invited_by is '被谁的个人邀请码带进来的。';

-- 自己改资料时不能顺手把 invited 改成 true。
-- 原来只靠 update 策略，任何人都能给自己激活；这里补一道触发器兜底。
create or replace function public.guard_profile_self_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or public.is_admin() then
    return new;
  end if;

  if new.invited is distinct from old.invited
     or new.invited_by is distinct from old.invited_by
     or new.created_at is distinct from old.created_at then
    raise exception '不能修改邀请状态';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_self_guard on public.profiles;
create trigger profiles_self_guard
  before update on public.profiles
  for each row execute function public.guard_profile_self_update();

-- 公开资料视图多给名片需要的字段；只暴露已激活成员。
-- 注意：列只能往后加，不能改前面的顺序。
create or replace view public.public_profiles as
  select id, nickname, avatar_url, bio, mc_id, created_at
  from public.profiles
  where invited;

grant select on public.public_profiles to anon, authenticated;

-- ---------- 2. 个人邀请码 ----------

alter table public.invite_codes add column if not exists owner_id uuid
  references auth.users (id) on delete cascade;

create index if not exists invite_codes_owner_idx on public.invite_codes (owner_id);

-- 返回当前用户的个人邀请码；没有就现场生成一枚。
-- 一枚用完后会再生成新的，不占用旧记录。
create or replace function public.my_invite_code()
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  code_hit text;
  tries int := 0;
begin
  if me is null then
    raise exception '请先登录';
  end if;
  if not public.is_member() then
    raise exception '账号还没激活';
  end if;

  select code into code_hit
    from public.invite_codes
   where owner_id = me
     and active
     and used < max_uses
   order by created_at desc
   limit 1;

  if code_hit is not null then
    return code_hit;
  end if;

  loop
    tries := tries + 1;
    code_hit := 'BLZ-' || upper(substr(md5(me::text || clock_timestamp()::text), 1, 6));
    begin
      insert into public.invite_codes (code, note, max_uses, active, owner_id)
      values (code_hit, '个人邀请码', 5, true, me);
      return code_hit;
    exception when unique_violation then
      if tries >= 5 then
        raise exception '邀请码生成失败，稍后再试';
      end if;
    end;
  end loop;
end;
$$;

revoke all on function public.my_invite_code() from public;
grant execute on function public.my_invite_code() to authenticated;

-- 兑换邀请码：补上「被谁邀请」和邀请成功的通知。
create or replace function public.redeem_invite(p_code text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  owner uuid;
  hit_owner uuid;
begin
  if me is null then
    return false;
  end if;

  -- 已经激活过就别再消耗一次使用次数
  if exists (select 1 from public.profiles where id = me and invited) then
    return true;
  end if;

  select owner_id into owner from public.invite_codes where code = p_code;
  if not found then
    return false;
  end if;

  -- 不能拿自己的码邀请自己
  if owner = me then
    return false;
  end if;

  update public.invite_codes
     set used = used + 1
   where code = p_code
     and active
     and used < max_uses
     and (expires_at is null or expires_at > now())
  returning owner_id into hit_owner;

  if not found then
    return false;
  end if;

  update public.profiles
     set invited = true,
         invited_by = coalesce(owner, invited_by)
   where id = me;

  if owner is not null and owner <> me then
    insert into public.notifications (user_id, actor_id, kind, title, body, href)
    values (owner, me, 'invite', '邀请成功', '你邀请的朋友加入了白鹭洲', '/islander/?id=' || me);
  end if;

  insert into public.notifications (user_id, kind, title, body, href)
  values (me, 'system', '欢迎来到白鹭洲', '可以先发一条动态，或者去个人名片看看', '/community/');

  return true;
end;
$$;

revoke all on function public.redeem_invite(text) from public;
grant execute on function public.redeem_invite(text) to authenticated;

-- ---------- 3. 通知 ----------

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  actor_id uuid references auth.users (id) on delete set null,
  kind text not null default 'system',      -- like / comment / review / invite / event / event_reminder / badge / system
  title text not null,
  body text,
  href text,
  deliver_at timestamptz not null default now(),  -- 未来时间 = 定时提醒，到点才显示
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, deliver_at desc);
create index if not exists notifications_unread_idx
  on public.notifications (user_id) where read_at is null;

alter table public.notifications enable row level security;

drop policy if exists notifications_read_own on public.notifications;
create policy notifications_read_own on public.notifications
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications
  for update using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists notifications_delete_own on public.notifications;
create policy notifications_delete_own on public.notifications
  for delete using (user_id = auth.uid());

grant select, update, delete on public.notifications to authenticated;

-- 点赞：通知动态作者
create or replace function public.notify_on_like()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner uuid;
  actor text;
  ptitle text;
begin
  select author_id, title into owner, ptitle from public.posts where id = new.post_id;
  if owner is null or owner = new.user_id then
    return new;
  end if;

  select nickname into actor from public.profiles where id = new.user_id;

  insert into public.notifications (user_id, actor_id, kind, title, body, href)
  values (owner, new.user_id, 'like', coalesce(actor, '有人') || ' 赞了你的动态', ptitle, '/p/?id=' || new.post_id);

  return new;
end;
$$;

drop trigger if exists likes_notify on public.likes;
create trigger likes_notify
  after insert on public.likes
  for each row execute function public.notify_on_like();

-- 评论：通知动态作者
create or replace function public.notify_on_comment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  owner uuid;
  actor text;
  ptitle text;
begin
  select author_id, title into owner, ptitle from public.posts where id = new.post_id;
  if owner is null or owner = new.user_id then
    return new;
  end if;

  if new.user_id is not null then
    select nickname into actor from public.profiles where id = new.user_id;
  end if;

  insert into public.notifications (user_id, actor_id, kind, title, body, href)
  values (
    owner,
    new.user_id,
    'comment',
    coalesce(actor, '有人') || ' 评论了你的动态',
    left(coalesce(new.body, ''), 80),
    '/p/?id=' || new.post_id || '#comments'
  );

  return new;
end;
$$;

drop trigger if exists comments_notify on public.comments;
create trigger comments_notify
  after insert on public.comments
  for each row execute function public.notify_on_comment();

-- 投稿审核结果：通过 / 退回
create or replace function public.notify_post_review()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  ptitle text;
begin
  ptitle := coalesce(new.title, '你的动态');

  if new.author_id is null or new.status is not distinct from old.status then
    return new;
  end if;

  if new.status = 'published' and old.status = 'pending' then
    insert into public.notifications (user_id, kind, title, body, href)
    values (new.author_id, 'review', '投稿通过了', ptitle, '/p/?id=' || new.id);
  elsif new.status = 'draft' and old.status = 'pending' then
    insert into public.notifications (user_id, kind, title, body, href)
    values (new.author_id, 'review', '投稿被退回了', ptitle || '，改一改可以再投', '/account/');
  end if;

  return new;
end;
$$;

drop trigger if exists posts_review_notify on public.posts;
create trigger posts_review_notify
  after update on public.posts
  for each row execute function public.notify_post_review();

-- ---------- 4. 签到 ----------

create table if not exists public.checkins (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.checkins enable row level security;

drop policy if exists checkins_read_own on public.checkins;
create policy checkins_read_own on public.checkins
  for select using (user_id = auth.uid() or public.is_admin());

grant select on public.checkins to authenticated;

create or replace function public.check_in()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'Asia/Shanghai')::date;
  inserted int := 0;
  total int := 0;
  streak int := 0;
begin
  if me is null then
    raise exception '请先登录';
  end if;
  if not public.is_member() then
    raise exception '账号还没激活';
  end if;

  insert into public.checkins (user_id, day)
  values (me, today)
  on conflict (user_id, day) do nothing;

  get diagnostics inserted = row_count;

  select count(*) into total from public.checkins where user_id = me;

  loop
    exit when not exists (
      select 1 from public.checkins where user_id = me and day = today - streak
    );
    streak := streak + 1;
    exit when streak >= 400;
  end loop;

  if inserted > 0 and streak in (7, 30) then
    if not exists (
      select 1 from public.notifications
       where user_id = me and kind = 'badge' and title = '连续签到 ' || streak || ' 天'
    ) then
      insert into public.notifications (user_id, kind, title, body, href)
      values (me, 'badge', '连续签到 ' || streak || ' 天', '这张名片又多了一点分量', '/islander/?id=' || me);
    end if;
  end if;

  return jsonb_build_object('ok', true, 'new', inserted > 0, 'streak', streak, 'total', total, 'today', today);
end;
$$;

revoke all on function public.check_in() from public;
grant execute on function public.check_in() to authenticated;

-- ---------- 5. 岛民名片 ----------

create or replace function public.islander_card(p_user uuid default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  uid uuid := coalesce(p_user, auth.uid());
  me uuid := auth.uid();
  pf public.profiles%rowtype;
  post_n int := 0;
  comment_n int := 0;
  like_n int := 0;
  view_n int := 0;
  check_n int := 0;
  streak int := 0;
  event_n int := 0;
  invite_n int := 0;
  joined_days int := 0;
  today date := (now() at time zone 'Asia/Shanghai')::date;
  badges jsonb;
begin
  if uid is null then
    return null;
  end if;

  select * into pf from public.profiles where id = uid and invited;
  if not found then
    return null;
  end if;

  select count(*) into post_n
    from public.posts where author_id = uid and status = 'published';
  select count(*) into comment_n
    from public.comments where user_id = uid and status = 'visible';
  select count(*) into like_n
    from public.likes l join public.posts p on p.id = l.post_id
   where p.author_id = uid and p.status = 'published';
  select coalesce(sum(views), 0) into view_n
    from public.posts where author_id = uid and status = 'published';
  select count(*) into check_n from public.checkins where user_id = uid;
  select coalesce(sum(used), 0) into invite_n
    from public.invite_codes where owner_id = uid;
  select count(*) into event_n
    from public.event_rsvps where user_id = uid and status = 'going';

  joined_days := greatest(0, (today - (pf.created_at at time zone 'Asia/Shanghai')::date));

  loop
    exit when not exists (
      select 1 from public.checkins where user_id = uid and day = today - streak
    );
    streak := streak + 1;
    exit when streak >= 400;
  end loop;

  badges := jsonb_build_array(
    jsonb_build_object('k', 'joined', 'name', '初见', 'desc', '来到白鹭洲', 'earned', true, 'now', 1, 'need', 1),
    jsonb_build_object('k', 'first_post', 'name', '第一个字', 'desc', '发布第一条动态', 'earned', post_n >= 1, 'now', post_n, 'need', 1),
    jsonb_build_object('k', 'liked10', 'name', '被看见', 'desc', '收到 10 个赞', 'earned', like_n >= 10, 'now', like_n, 'need', 10),
    jsonb_build_object('k', 'streak7', 'name', '连续七天', 'desc', '连续签到 7 天', 'earned', streak >= 7, 'now', streak, 'need', 7),
    jsonb_build_object('k', 'comment10', 'name', '搭话的人', 'desc', '发出 10 条评论', 'earned', comment_n >= 10, 'now', comment_n, 'need', 10),
    jsonb_build_object('k', 'event1', 'name', '一起玩过', 'desc', '报名一次活动', 'earned', event_n >= 1, 'now', event_n, 'need', 1),
    jsonb_build_object('k', 'invite1', 'name', '带朋友来', 'desc', '个人邀请码被使用一次', 'earned', invite_n >= 1, 'now', invite_n, 'need', 1),
    jsonb_build_object('k', 'stay30', 'name', '常驻', 'desc', '加入满 30 天', 'earned', joined_days >= 30, 'now', joined_days, 'need', 30)
  );

  return jsonb_build_object(
    'id', uid,
    'name', coalesce(nullif(pf.nickname, ''), '成员'),
    'avatar_url', pf.avatar_url,
    'bio', pf.bio,
    'mc_id', pf.mc_id,
    'joined_at', pf.created_at,
    'joined_days', joined_days,
    'stats', jsonb_build_object(
      'posts', post_n,
      'comments', comment_n,
      'likes', like_n,
      'views', view_n,
      'checkins', check_n,
      'streak', streak,
      'events', event_n,
      'invites', invite_n
    ),
    'badges', badges,
    'is_self', (me is not null and me = uid)
  );
end;
$$;

revoke all on function public.islander_card(uuid) from public;
grant execute on function public.islander_card(uuid) to anon, authenticated;

-- 本周活跃榜：动态 5 分、评论 2 分、点赞和签到各 1 分。
-- 只统计已激活成员，返回前 8 名和当前用户的排名。
create or replace function public.activity_leaderboard()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with bounds as (
    select now() - interval '7 days' as since
  ),
  scores as (
    select
      p.id,
      coalesce(nullif(p.nickname, ''), '成员') as name,
      p.avatar_url,
      (select count(*) from public.posts x
        where x.author_id = p.id and x.status = 'published' and x.created_at >= b.since) * 5
      + (select count(*) from public.comments x
        where x.user_id = p.id and x.status = 'visible' and x.created_at >= b.since) * 2
      + (select count(*) from public.likes x
        where x.user_id = p.id and x.created_at >= b.since) * 1
      + (select count(*) from public.checkins x
        where x.user_id = p.id and x.created_at >= b.since) * 1 as points
    from public.profiles p
    cross join bounds b
    where p.invited
  ),
  ranked as (
    select id, name, avatar_url, points,
           rank() over (order by points desc, name asc) as rnk
    from scores
    where points > 0
  )
  select jsonb_build_object(
    'top', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', id, 'name', name, 'avatar_url', avatar_url, 'points', points, 'rank', rnk
      ) order by points desc, name asc)
      from (select * from ranked order by points desc, name asc limit 8) t
    ), '[]'::jsonb),
    'me', (select jsonb_build_object('rank', rnk, 'points', points) from ranked where id = auth.uid())
  );
$$;

revoke all on function public.activity_leaderboard() from public;
grant execute on function public.activity_leaderboard() to anon, authenticated;

-- ---------- 6. 活动报名 ----------

alter table public.events add column if not exists capacity int;
alter table public.events add column if not exists start_at timestamptz;
alter table public.events add column if not exists recap text;

comment on column public.events.capacity is '人数上限。0 或空 = 不限，超出自动进候补。';
comment on column public.events.start_at is '开始时间。填了才能加日历和发提醒。';
comment on column public.events.recap is '活动结束后的一两句回顾。';

create table if not exists public.event_rsvps (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  status text not null default 'going',     -- going 已报名 / waitlist 候补 / cancelled 已取消
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, user_id)
);

drop trigger if exists event_rsvps_touch on public.event_rsvps;
create trigger event_rsvps_touch
  before update on public.event_rsvps
  for each row execute function public.touch_updated_at();

alter table public.event_rsvps enable row level security;

-- 普通用户只读自己的报名；人数和头像走下面的 definer 函数。
drop policy if exists event_rsvps_read_own on public.event_rsvps;
create policy event_rsvps_read_own on public.event_rsvps
  for select using (user_id = auth.uid() or public.is_admin());

drop policy if exists event_rsvps_write_admin on public.event_rsvps;
create policy event_rsvps_write_admin on public.event_rsvps
  for all using (public.is_admin()) with check (public.is_admin());

grant select on public.event_rsvps to authenticated;

-- 给某个活动里已报名的人排一条提醒；重复报名不会堆很多条。
create or replace function public.schedule_event_reminder(
  p_user uuid,
  p_event uuid,
  p_title text,
  p_start timestamptz
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  href text;
begin
  href := '/events/#event-' || p_event;

  delete from public.notifications
   where user_id = p_user and kind = 'event_reminder' and href = href;

  if p_start is not null and p_start > now() then
    insert into public.notifications (user_id, kind, title, body, href, deliver_at)
    values (
      p_user,
      'event_reminder',
      '活动提醒：' || p_title,
      '快开始了，记得上线',
      href,
      greatest(now(), p_start - interval '24 hours')
    );
  end if;
end;
$$;

revoke all on function public.schedule_event_reminder(uuid, uuid, text, timestamptz) from public;

-- 所有已发布活动的报名概况，一次拿全：人数 + 前几个头像 + 我的状态。
create or replace function public.events_rsvp_overview()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(jsonb_object_agg(
    e.id,
    jsonb_build_object(
      'going', (select count(*) from public.event_rsvps r
                 where r.event_id = e.id and r.status = 'going'),
      'waitlist', (select count(*) from public.event_rsvps r
                    where r.event_id = e.id and r.status = 'waitlist'),
      'mine', (select r.status from public.event_rsvps r
                where r.event_id = e.id and r.user_id = auth.uid() limit 1),
      'faces', coalesce((
        select jsonb_agg(jsonb_build_object(
          'name', coalesce(nullif(p.nickname, ''), '成员'),
          'avatar_url', p.avatar_url
        ) order by r.created_at)
        from (
          select * from public.event_rsvps
           where event_id = e.id and status = 'going'
           order by created_at
           limit 6
        ) r
        left join public.profiles p on p.id = r.user_id
      ), '[]'::jsonb)
    )
  ), '{}'::jsonb)
  from public.events e
  where e.status = 'published';
$$;

revoke all on function public.events_rsvp_overview() from public;
grant execute on function public.events_rsvp_overview() to anon, authenticated;

-- 报名：满员进候补；已经有状态就直接返回。
create or replace function public.rsvp_event(p_event uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  ev public.events%rowtype;
  my public.event_rsvps%rowtype;
  going int := 0;
  wait_n int := 0;
  st text;
  href text;
begin
  if me is null then
    raise exception '请先登录';
  end if;
  if not public.is_member() then
    raise exception '账号还没激活';
  end if;

  select * into ev from public.events
   where id = p_event and status = 'published'
   for update;
  if not found then
    raise exception '活动不存在或还没发布';
  end if;

  href := '/events/#event-' || p_event;

  select * into my from public.event_rsvps
   where event_id = p_event and user_id = me;

  if found and my.status in ('going', 'waitlist') then
    select count(*) into going from public.event_rsvps
     where event_id = p_event and status = 'going';
    select count(*) into wait_n from public.event_rsvps
     where event_id = p_event and status = 'waitlist';
    return jsonb_build_object(
      'status', my.status, 'going', going, 'waitlist', wait_n, 'capacity', ev.capacity
    );
  end if;

  select count(*) into going from public.event_rsvps
   where event_id = p_event and status = 'going';

  if ev.capacity is null or ev.capacity <= 0 or going < ev.capacity then
    st := 'going';
  else
    st := 'waitlist';
  end if;

  insert into public.event_rsvps (event_id, user_id, status)
  values (p_event, me, st)
  on conflict (event_id, user_id)
  do update set status = excluded.status, created_at = now(), updated_at = now();

  if st = 'waitlist' then
    insert into public.notifications (user_id, kind, title, body, href)
    values (me, 'event', '已进入候补', ev.title || ' 名额满了，有人退出会自动转正', href);
  elsif ev.start_at is not null and ev.start_at > now() then
    perform public.schedule_event_reminder(me, p_event, ev.title, ev.start_at);
  end if;

  select count(*) into going from public.event_rsvps
   where event_id = p_event and status = 'going';
  select count(*) into wait_n from public.event_rsvps
   where event_id = p_event and status = 'waitlist';

  return jsonb_build_object(
    'status', st, 'going', going, 'waitlist', wait_n, 'capacity', ev.capacity
  );
end;
$$;

revoke all on function public.rsvp_event(uuid) from public;
grant execute on function public.rsvp_event(uuid) to authenticated;

-- 取消报名：如果取消的是正式名额，按排队顺序把第一个候补转正。
create or replace function public.cancel_rsvp(p_event uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  ev public.events%rowtype;
  my public.event_rsvps%rowtype;
  nxt public.event_rsvps%rowtype;
  going int := 0;
  wait_n int := 0;
  href text;
begin
  if me is null then
    raise exception '请先登录';
  end if;

  select * into ev from public.events where id = p_event;
  select * into my from public.event_rsvps
   where event_id = p_event and user_id = me
   for update;

  if not found or my.status not in ('going', 'waitlist') then
    select count(*) into going from public.event_rsvps
     where event_id = p_event and status = 'going';
    select count(*) into wait_n from public.event_rsvps
     where event_id = p_event and status = 'waitlist';
    return jsonb_build_object(
      'status', 'cancelled', 'going', going, 'waitlist', wait_n, 'capacity', ev.capacity
    );
  end if;

  href := '/events/#event-' || p_event;

  update public.event_rsvps
     set status = 'cancelled', updated_at = now()
   where event_id = p_event and user_id = me;

  delete from public.notifications
   where user_id = me and kind = 'event_reminder' and href = href;

  if my.status = 'going' then
    select * into nxt from public.event_rsvps
     where event_id = p_event and status = 'waitlist'
     order by created_at
     limit 1
     for update;

    if found then
      update public.event_rsvps
         set status = 'going', updated_at = now()
       where id = nxt.id;

      insert into public.notifications (user_id, kind, title, body, href)
      values (nxt.user_id, 'event', '候补转正', coalesce(ev.title, '活动') || ' 有空位了，你已报名成功', href);

      if ev.start_at is not null and ev.start_at > now() then
        perform public.schedule_event_reminder(nxt.user_id, p_event, coalesce(ev.title, '活动'), ev.start_at);
      end if;
    end if;
  end if;

  select count(*) into going from public.event_rsvps
   where event_id = p_event and status = 'going';
  select count(*) into wait_n from public.event_rsvps
   where event_id = p_event and status = 'waitlist';

  return jsonb_build_object(
    'status', 'cancelled', 'going', going, 'waitlist', wait_n, 'capacity', ev.capacity
  );
end;
$$;

revoke all on function public.cancel_rsvp(uuid) from public;
grant execute on function public.cancel_rsvp(uuid) to authenticated;

-- 后台的报名名单：只有管理员能读到行，视图本身不含写权限。
create or replace view public.admin_event_rsvps as
  select
    r.id,
    r.event_id,
    e.title as event_title,
    e.event_date,
    e.start_at,
    coalesce(nullif(p.nickname, ''), '成员') as nickname,
    r.status,
    r.created_at
  from public.event_rsvps r
  join public.events e on e.id = r.event_id
  left join public.profiles p on p.id = r.user_id
  where public.is_admin();

grant select on public.admin_event_rsvps to authenticated;

-- ---------- 做完检查 ----------
-- select public.islander_card();                      -- 登录后调用，看自己的名片
-- select public.activity_leaderboard();               -- 本周活跃榜
-- select public.events_rsvp_overview();               -- 活动报名概况
-- select code, owner_id, used, max_uses from public.invite_codes order by created_at desc;
-- select * from public.notifications order by created_at desc limit 20;
-- 改自己的昵称不应能改 invited：
-- update public.profiles set invited = true where id = auth.uid();

