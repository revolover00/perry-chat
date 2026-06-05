-- Reactions for group messages
CREATE TABLE IF NOT EXISTS public.group_message_reactions (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  message_id uuid NOT NULL,
  profile_id uuid NOT NULL,
  emoji text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (message_id, profile_id, emoji)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.group_message_reactions TO authenticated;
GRANT ALL ON public.group_message_reactions TO service_role;

ALTER TABLE public.group_message_reactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY group_reactions_select_member ON public.group_message_reactions
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.group_messages gm
    WHERE gm.id = message_id
      AND public.is_group_member(gm.group_id, public.current_profile_id())
  ));

CREATE POLICY group_reactions_insert_own ON public.group_message_reactions
  FOR INSERT TO authenticated
  WITH CHECK (
    profile_id = public.current_profile_id()
    AND EXISTS (
      SELECT 1 FROM public.group_messages gm
      WHERE gm.id = message_id
        AND public.is_group_member(gm.group_id, public.current_profile_id())
    )
  );

CREATE POLICY group_reactions_delete_own ON public.group_message_reactions
  FOR DELETE TO authenticated
  USING (profile_id = public.current_profile_id());

ALTER PUBLICATION supabase_realtime ADD TABLE public.group_message_reactions;
ALTER TABLE public.group_message_reactions REPLICA IDENTITY FULL;
ALTER TABLE public.group_messages REPLICA IDENTITY FULL;