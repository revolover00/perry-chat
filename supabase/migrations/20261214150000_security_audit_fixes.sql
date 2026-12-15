-- Security audit fixes (owner-directed review).
--
-- 1) leaderboard_for leaked message counts for arbitrary profiles: it runs
--    SECURITY DEFINER, so it must only ever count the caller + their friends.
-- 2) The invite self-join RLS clause let ANY authenticated user insert their
--    own membership into ANY group that merely had a non-null invite_code —
--    knowledge of the code was never proven. Revert the clause and gate the
--    join behind a function that validates the code server-side.
-- 3) saved_messages accepted rows referencing messages the caller is not
--    part of. Require participation in the parent message.

-- ── 1) leaderboard_for: scope to self + friends ─────────────────────────────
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
      and (
        sender_id = public.current_profile_id()
        or public.are_friends(sender_id, public.current_profile_id())
      )
    group by sender_id
    union all
    select sender_id as profile_id, count(*) as total
    from public.group_messages
    where sender_id = any (ids)
      and (
        sender_id = public.current_profile_id()
        or public.are_friends(sender_id, public.current_profile_id())
      )
    group by sender_id
  ) s
  group by s.profile_id
  order by total desc;
$$;

revoke execute on function public.leaderboard_for(uuid[]) from public, anon;
grant execute on function public.leaderboard_for(uuid[]) to authenticated, service_role;

-- ── 2) invite join: prove knowledge of the code server-side ────────────────
drop policy if exists group_members_insert_allowed on public.group_members;
create policy group_members_insert_allowed
  on public.group_members for insert to authenticated
  with check (
    (
      public.is_group_admin(group_id, public.current_profile_id())
      OR EXISTS (
        SELECT 1 FROM public.groups g
        WHERE g.id = group_id AND g.created_by = public.current_profile_id()
      )
      OR (
        public.is_group_member(group_id, public.current_profile_id())
        AND EXISTS (
          SELECT 1 FROM public.groups g
          WHERE g.id = group_id AND g.who_can_add = 'all'
        )
      )
      -- NOTE: no self-join escape hatch here on purpose — joins with an
      -- invite link go through join_group_by_invite() which validates the
      -- code before inserting (knowledge of the code = authorization).
    )
    AND (
      profile_id = public.current_profile_id()
      OR EXISTS (
        SELECT 1 FROM public.profiles p
        WHERE p.id = profile_id
          AND (
            p.allow_group_add = 'anyone'
            OR public.are_friends(p.id, public.current_profile_id())
          )
      )
    )
  );

create or replace function public.join_group_by_invite(_code text)
returns uuid
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  v_group uuid;
  v_uid uuid;
begin
  v_uid := public.current_profile_id();
  if v_uid is null or _code is null or length(_code) < 6 then
    return null;
  end if;

  select id into v_group
  from public.groups
  where invite_code = _code
  limit 1;

  if v_group is null then
    return null;
  end if;

  insert into public.group_members (group_id, profile_id, role)
  values (v_group, v_uid, 'member')
  on conflict (group_id, profile_id) do nothing;

  return v_group;
end;
$$;

revoke execute on function public.join_group_by_invite(text) from public, anon;
grant execute on function public.join_group_by_invite(text) to authenticated, service_role;

-- ── 3) saved_messages: only messages the caller participates in ────────────
drop policy if exists saved_messages_insert_own on public.saved_messages;
create policy saved_messages_insert_own
  on public.saved_messages for insert to authenticated
  with check (
    profile_id = public.current_profile_id()
    AND EXISTS (
      SELECT 1 FROM public.messages m
      WHERE m.id = message_id
        AND (
          m.sender_id = public.current_profile_id()
          OR m.receiver_id = public.current_profile_id()
        )
    )
  );
