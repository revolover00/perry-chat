-- Stories table
CREATE TABLE public.stories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  profile_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  media_url TEXT,
  media_type TEXT NOT NULL DEFAULT 'image', -- image | video | text
  caption TEXT,
  bg_color TEXT,
  text_content TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '24 hours')
);

CREATE INDEX idx_stories_profile ON public.stories(profile_id, created_at DESC);
CREATE INDEX idx_stories_expires ON public.stories(expires_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.stories TO authenticated;
GRANT ALL ON public.stories TO service_role;

ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;

CREATE POLICY stories_select_active ON public.stories
  FOR SELECT TO authenticated
  USING (expires_at > now());

CREATE POLICY stories_insert_own ON public.stories
  FOR INSERT TO authenticated
  WITH CHECK (profile_id = public.current_profile_id());

CREATE POLICY stories_delete_own ON public.stories
  FOR DELETE TO authenticated
  USING (profile_id = public.current_profile_id());

-- Story views
CREATE TABLE public.story_views (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  story_id UUID NOT NULL REFERENCES public.stories(id) ON DELETE CASCADE,
  viewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (story_id, viewer_id)
);

CREATE INDEX idx_story_views_story ON public.story_views(story_id);

GRANT SELECT, INSERT, DELETE ON public.story_views TO authenticated;
GRANT ALL ON public.story_views TO service_role;

ALTER TABLE public.story_views ENABLE ROW LEVEL SECURITY;

-- viewer can see own views; story owner can see all views of their stories
CREATE POLICY story_views_select ON public.story_views
  FOR SELECT TO authenticated
  USING (
    viewer_id = public.current_profile_id()
    OR EXISTS (
      SELECT 1 FROM public.stories s
      WHERE s.id = story_views.story_id
        AND s.profile_id = public.current_profile_id()
    )
  );

CREATE POLICY story_views_insert_own ON public.story_views
  FOR INSERT TO authenticated
  WITH CHECK (viewer_id = public.current_profile_id());

-- Profile additions
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS spotify_track_url TEXT,
  ADD COLUMN IF NOT EXISTS spotify_track_title TEXT,
  ADD COLUMN IF NOT EXISTS spotify_track_artist TEXT,
  ADD COLUMN IF NOT EXISTS spotify_track_image TEXT;

-- Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.stories;
ALTER PUBLICATION supabase_realtime ADD TABLE public.story_views;