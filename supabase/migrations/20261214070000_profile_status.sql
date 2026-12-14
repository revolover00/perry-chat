-- Phase 2 · status: custom status (emoji + text) on profiles.
-- Set from Settings → Status; shown on the public profile sheet.

alter table public.profiles
  add column if not exists status text;

alter table public.profiles
  add column if not exists status_emoji text;

comment on column public.profiles.status is
  'Free-text custom status (max 40 chars, client-enforced).';
comment on column public.profiles.status_emoji is
  'Emoji shown before the custom status text.';
