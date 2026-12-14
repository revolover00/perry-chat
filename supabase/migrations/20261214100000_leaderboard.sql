-- Phase 2 · leaderboard: read-only aggregate of messages sent (DM + group)
-- across a set of profiles. One round-trip instead of per-sender counts.

create or replace function public.leaderboard_for(ids uuid[])
returns table (profile_id uuid, total bigint)
language sql
stable
security definer
set search_path = public
as $$
  select s.profile_id, sum(s.total)::bigint as total
  from (
    select sender_id as profile_id, count(*) as total
    from public.messages
    where sender_id = any (ids)
    group by sender_id
    union all
    select sender_id as profile_id, count(*) as total
    from public.group_messages
    where sender_id = any (ids)
    group by sender_id
  ) s
  group by s.profile_id
  order by total desc;
$$;

revoke execute on function public.leaderboard_for(uuid[]) from public, anon;
grant execute on function public.leaderboard_for(uuid[]) to authenticated, service_role;
