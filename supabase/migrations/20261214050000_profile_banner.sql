-- Profile banner (spec Phase 1 item 5). APPLIES ONLY WITH EXPLICIT
-- OWNER APPROVAL.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS banner_url text;
