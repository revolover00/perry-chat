-- Status & story system: story-replies carry their context into the DM.
-- When someone replies to a status/story, the DM message stores a snapshot
-- of the story so the quote renders even after the story expires (24h).
ALTER TABLE public.messages
  ADD COLUMN IF NOT EXISTS reply_story jsonb;

COMMENT ON COLUMN public.messages.reply_story IS
  'Snapshot of the replied status/story: {id, owner_id, kind: text|media, text, bg_color, media_url, media_type}.';
