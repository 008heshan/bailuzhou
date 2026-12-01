-- ============================================================
-- 白鹭洲 · 五期：社区统计一次拿全
-- 在 phase4.sql 之后执行。可以重复执行。
--
-- 为什么要有这个函数：
--   社区页右栏那四个数字，以前是前端拉「全部评论」再自己数，
--   评论一多就是白扔流量。这里在数据库里数完，一次返回。
--   时间按北京时间算（服务器是 UTC，所以整体 +8 再 trunc）。
-- ============================================================

create or replace function public.community_stats()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  with bounds as (
    select date_trunc('day', now() + interval '8 hours') - interval '8 hours' as today_start,
           date_trunc('day', now() + interval '8 hours') - interval '32 hours' as yday_start
  ),
  p as (
    select count(*)::int as total,
           count(*) filter (where created_at >= b.today_start)::int as today,
           count(*) filter (where created_at >= b.yday_start
                              and created_at < b.today_start)::int as yesterday
    from public.posts, bounds b
    where status = 'published'
  ),
  who as (
    select count(distinct uid)::int as n
    from (
      select author_id as uid from public.posts
       where status = 'published' and author_id is not null
      union
      select user_id as uid from public.comments
       where user_id is not null and status = 'visible'
    ) t
  ),
  m as (
    select count(*)::int as n from public.members where status = 'published'
  ),
  a as (
    select count(*)::int as n from public.articles where status = 'published'
  )
  select jsonb_build_object(
    'posts', p.total,
    'today', p.today,
    'yesterday', p.yesterday,
    'people', who.n,
    'members', m.n,
    'articles', a.n
  )
  from p, who, m, a;
$$;

grant execute on function public.community_stats() to anon, authenticated;

-- 做完检查：
-- select public.community_stats();
