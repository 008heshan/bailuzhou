-- ============================================================
-- 修复：账号在触发器建好之前注册，缺 profile 行
-- 在 SQL Editor 里执行一次即可，可重复执行。
-- ============================================================

-- 1. 给所有缺资料的老账号补一行
insert into public.profiles (id, nickname)
select
  u.id,
  coalesce(
    nullif(u.raw_user_meta_data ->> 'nickname', ''),
    split_part(u.email, '@', 1)
  )
from auth.users u
on conflict (id) do nothing;

-- 2. 兑换邀请码时，如果资料行不存在就先补上再激活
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

  -- 兜底：老账号可能没有资料行
  insert into public.profiles (id) values (auth.uid())
  on conflict (id) do nothing;

  update public.profiles set invited = true where id = auth.uid();
  return true;
end;
$$;

grant execute on function public.redeem_invite(text) to authenticated;

-- 3. 顺便确认触发器在（重复执行无害）
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 检查：每个 auth 用户都应该有对应资料
-- select u.email, p.nickname, p.invited
-- from auth.users u left join public.profiles p on p.id = u.id
-- order by u.created_at desc;
