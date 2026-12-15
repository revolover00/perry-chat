-- Per-user language preference (Settings → Language, translation helpers).
-- The app code and generated types already referenced profiles.preferred_language,
-- but the column was never created — which made SettingsPage's SELECT fail with
-- HTTP 400 and left the page stuck on its loading spinner.
ALTER TABLE profiles
  ADD COLUMN IF NOT EXISTS preferred_language text NOT NULL DEFAULT 'en';
