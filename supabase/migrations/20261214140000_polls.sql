-- Phase 3 · polls: votes on messages with message_type = 'poll'
-- (question/options live in messages.content as JSON).

create table if not exists public.poll_votes (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages (id) on delete cascade,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  option_index integer not null check (option_index >= 0),
  created_at timestamptz not null default now(),
  unique (message_id, profile_id)
);

alter table public.poll_votes enable row level security;

-- visible/ votable only by the two participants of the underlying message
create policy poll_votes_select_participants
  on public.poll_votes for select to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_id
        and (m.sender_id = public.current_profile_id() or m.receiver_id = public.current_profile_id())
    )
  );

create policy poll_votes_insert_participants
  on public.poll_votes for insert to authenticated
  with check (
    profile_id = public.current_profile_id()
    and exists (
      select 1 from public.messages m
      where m.id = message_id
        and (m.sender_id = public.current_profile_id() or m.receiver_id = public.current_profile_id())
    )
  );

-- change your vote
create policy poll_votes_update_own
  on public.poll_votes for update to authenticated
  using (profile_id = public.current_profile_id())
  with check (profile_id = public.current_profile_id());

create policy poll_votes_delete_own
  on public.poll_votes for delete to authenticated
  using (profile_id = public.current_profile_id());

create index if not exists poll_votes_message_idx on public.poll_votes (message_id);

alter publication supabase_realtime add table public.poll_votes;
alter table public.poll_votes replica identity full;
