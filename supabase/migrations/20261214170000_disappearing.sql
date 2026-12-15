-- Phase 3 · disappearing: per-conversation message expiry.
--
-- chat_settings holds the shared timer per pair (pair_key = sorted uuids
-- joined by ':'). messages.expires_at is set by the sender at insert time.
-- SELECT hides expired rows server-side; EITHER participant may hard-delete
-- expired rows (cleanup happens from any open client). All original policy
-- semantics are preserved — only the expiry clauses are added.

create table if not exists public.chat_settings (
  pair_key text primary key,
  disappearing_hours integer not null default 0
    check (disappearing_hours in (0, 1, 24, 168)),
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),
  check (pair_key like '%:%')
);

alter table public.chat_settings enable row level security;

create policy chat_settings_select_participants
  on public.chat_settings for select to authenticated
  using (
    split_part(pair_key, ':', 1) = public.current_profile_id()::text
    OR split_part(pair_key, ':', 2) = public.current_profile_id()::text
  );

create policy chat_settings_upsert_participants
  on public.chat_settings for insert to authenticated
  with check (
    (
      split_part(pair_key, ':', 1) = public.current_profile_id()::text
      OR split_part(pair_key, ':', 2) = public.current_profile_id()::text
    )
    AND updated_by = public.current_profile_id()
  );

create policy chat_settings_update_participants
  on public.chat_settings for update to authenticated
  using (
    split_part(pair_key, ':', 1) = public.current_profile_id()::text
    OR split_part(pair_key, ':', 2) = public.current_profile_id()::text
  )
  with check (updated_by = public.current_profile_id());

alter table public.messages add column if not exists expires_at timestamptz;

-- SELECT: participants only, expired rows invisible (original semantics + expiry)
drop policy if exists messages_select_own on public.messages;
create policy messages_select_own
  on public.messages for select to authenticated
  using (
    (
      sender_id = public.current_profile_id()
      OR receiver_id = public.current_profile_id()
    )
    AND (expires_at IS NULL OR expires_at > now())
  );

-- INSERT: original sender + not-blocked check, sane expiry only
drop policy if exists messages_insert_own on public.messages;
create policy messages_insert_own
  on public.messages for insert to authenticated
  with check (
    sender_id = public.current_profile_id()
    AND NOT public.is_blocked_between(sender_id, receiver_id)
    AND (expires_at IS NULL OR expires_at > now())
  );

-- DELETE: sender may always hard-delete their own; either participant may
-- purge rows that have already expired (cleanup path).
drop policy if exists messages_delete_sender on public.messages;
create policy messages_delete_sender
  on public.messages for delete to authenticated
  using (
    sender_id = public.current_profile_id()
    OR (
      expires_at IS NOT NULL
      AND expires_at <= now()
      AND (
        sender_id = public.current_profile_id()
        OR receiver_id = public.current_profile_id()
      )
    )
  );
