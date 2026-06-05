DROP POLICY IF EXISTS groups_insert_self ON public.groups;
CREATE POLICY groups_insert_self ON public.groups
  FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = created_by AND p.auth_user_id = auth.uid()
    )
  );