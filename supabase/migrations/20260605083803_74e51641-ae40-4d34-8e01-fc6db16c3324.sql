DROP POLICY IF EXISTS groups_select_member ON public.groups;
DROP POLICY IF EXISTS "groups_select_member" ON public.groups;

CREATE POLICY groups_select_member_or_creator ON public.groups
  FOR SELECT TO authenticated
  USING (
    public.is_group_member(id, public.current_profile_id())
    OR created_by = public.current_profile_id()
  );