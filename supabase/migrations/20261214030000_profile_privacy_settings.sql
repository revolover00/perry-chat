-- Privacy basics (spec Phase 1 item 8): last-seen visibility, read
-- receipts, friend-request policy. Display/UX-level preferences; blocked
-- list already exists. APPLIES ONLY WITH EXPLICIT OWNER APPROVAL.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS last_seen_visibility text NOT NULL DEFAULT 'everyone',
  ADD COLUMN IF NOT EXISTS read_receipts_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS friend_request_policy text NOT NULL DEFAULT 'everyone';

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_last_seen_visibility_check
  CHECK (last_seen_visibility IN ('everyone', 'contacts', 'nobody'));

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_friend_request_policy_check
  CHECK (friend_request_policy IN ('everyone', 'nobody'));
