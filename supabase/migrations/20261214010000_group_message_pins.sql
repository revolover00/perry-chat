-- Group message pins (spec Phase 1 item 7).
-- Mirrors the DM `message_pins` pattern: any group member may pin up to
-- 3 messages; pins die with their message/group. Separate table (not a
-- column on group_messages) so members can pin EACH OTHER's messages —
-- group_messages RLS only lets the sender update their own rows.
-- NOTE: this migration is committed with the feature but must be APPLIED
-- to production only with explicit owner approval (see PR).

CREATE TABLE public.group_message_pins (
  message_id UUID NOT NULL PRIMARY KEY REFERENCES public.group_messages(id) ON DELETE CASCADE,
  group_id UUID NOT NULL REFERENCES public.groups(id) ON DELETE CASCADE,
  pinned_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX group_message_pins_group_idx ON public.group_message_pins (group_id);

GRANT SELECT, INSERT, DELETE ON public.group_message_pins TO authenticated;
GRANT ALL ON public.group_message_pins TO service_role;

ALTER TABLE public.group_message_pins ENABLE ROW LEVEL SECURITY;

-- Any member can see the group's pins
CREATE POLICY "group_message_pins_select_member" ON public.group_message_pins
  FOR SELECT TO authenticated
  USING (public.is_group_member(group_id, public.current_profile_id()));

-- Any member may pin (as themselves)
CREATE POLICY "group_message_pins_insert_member" ON public.group_message_pins
  FOR INSERT TO authenticated
  WITH CHECK (
    pinned_by = public.current_profile_id()
    AND public.is_group_member(group_id, public.current_profile_id())
  );

-- Any member may unpin (same as DMs, where either side can unpin)
CREATE POLICY "group_message_pins_delete_member" ON public.group_message_pins
  FOR DELETE TO authenticated
  USING (public.is_group_member(group_id, public.current_profile_id()));

-- Max 3 pinned messages per group (mirrors the DM `pin_limit` rule)
CREATE OR REPLACE FUNCTION public.enforce_group_pin_limit()
RETURNS TRIGGER AS $$
BEGIN
  IF (SELECT count(*) FROM public.group_message_pins WHERE group_id = NEW.group_id) >= 3 THEN
    RAISE EXCEPTION 'pin_limit' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER group_message_pins_limit
  BEFORE INSERT ON public.group_message_pins
  FOR EACH ROW EXECUTE FUNCTION public.enforce_group_pin_limit();

-- Broadcast pin changes to members (existing group realtime channel)
ALTER PUBLICATION supabase_realtime ADD TABLE public.group_message_pins;
