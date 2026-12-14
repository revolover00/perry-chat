-- Onboarding wizard (spec Phase 1 item 9). Existing accounts are
-- backfilled so only NEW signups see the wizard.
-- APPLIES ONLY WITH EXPLICIT OWNER APPROVAL.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;

-- Backfill: everyone who already has an account skips the wizard
UPDATE public.profiles
SET onboarding_completed_at = now()
WHERE onboarding_completed_at IS NULL;
