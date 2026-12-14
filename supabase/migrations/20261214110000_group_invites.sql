-- Phase 2 · invite: per-group invite links.
-- groups.invite_code (null = link disabled). Joining with a valid link is
-- allowed by RLS only when the group has an active code and the row being
-- inserted is the caller's own membership (profile_id = current profile).

alter table public.groups
  add column if not exists invite_code text;

comment on column public.groups.invite_code is
  'Short join code for invite links (/chat?join=CODE). NULL disables the link.';

-- Recreate the insert policy with the invite-link escape hatch appended.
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
      OR (
        profile_id = public.current_profile_id()
        AND EXISTS (
          SELECT 1 FROM public.groups g
          WHERE g.id = group_id AND g.invite_code IS NOT NULL
        )
      )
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
