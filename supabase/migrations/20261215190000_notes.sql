-- Instagram-style Notes: short text (+ optional music) shown in a tray
-- above the chat list. One active note per person, expires after 24h.
CREATE TABLE IF NOT EXISTS public.notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  content TEXT NOT NULL DEFAULT '' CHECK (char_length(content) <= 150),
  music JSONB, -- { title, artist, url } — catalog path or perry-media: upload
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE INDEX IF NOT EXISTS idx_notes_active ON public.notes(expires_at);
CREATE INDEX IF NOT EXISTS idx_notes_profile ON public.notes(profile_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.notes TO authenticated;
ALTER TABLE public.notes ENABLE ROW LEVEL SECURITY;

-- Visible to: the author + friends (never across blocks), while unexpired.
CREATE POLICY notes_select_visible ON public.notes
  FOR SELECT TO authenticated
  USING (
    expires_at > now()
    AND NOT public.is_blocked_between(profile_id, public.current_profile_id())
    AND (
      profile_id = public.current_profile_id()
      OR public.are_friends(profile_id, public.current_profile_id())
    )
  );

CREATE POLICY notes_insert_own ON public.notes
  FOR INSERT TO authenticated
  WITH CHECK (profile_id = public.current_profile_id());

CREATE POLICY notes_delete_own ON public.notes
  FOR DELETE TO authenticated
  USING (profile_id = public.current_profile_id());

CREATE POLICY notes_update_own ON public.notes
  FOR UPDATE TO authenticated
  USING (profile_id = public.current_profile_id())
  WITH CHECK (profile_id = public.current_profile_id());

ALTER PUBLICATION supabase_realtime ADD TABLE public.notes;
