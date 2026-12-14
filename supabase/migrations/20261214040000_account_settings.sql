-- Account settings (item 6): the live schema carries two profiles columns
-- that were never recorded in migration history. Fresh hydrates need them
-- for username-change cooldowns and soft account deletion.

alter table public.profiles
  add column if not exists username_changed_at timestamptz;

alter table public.profiles
  add column if not exists deleted_at timestamptz;

comment on column public.profiles.username_changed_at is
  'Last username change — drives the client-side cooldown before another change.';
comment on column public.profiles.deleted_at is
  'Soft-delete marker set by account deletion; filters hide the profile.';
