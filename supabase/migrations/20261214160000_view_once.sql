-- Phase 3 · view-once: media the receiver can reveal exactly once.
-- The row's existence = already opened (immutable: no update/delete policies).

create table if not exists public.view_once_views (
  message_id uuid primary key references public.messages (id) on delete cascade,
  opened_at timestamptz not null default now()
);

alter table public.view_once_views enable row level security;

create policy view_once_views_select_participants
  on view_once_views for select to authenticated
  using (
    exists (
      select 1 from public.messages m
      where m.id = message_id
        and (m.sender_id = public.current_profile_id() or m.receiver_id = public.current_profile_id())
    )
  );

-- only the receiver may mark it opened, and only while it is still theirs
create policy view_once_views_insert_receiver
  on view_once_views for insert to authenticated
  with check (
    exists (
      select 1 from public.messages m
      where m.id = message_id
        and m.message_type = 'view_once'
        and m.receiver_id = public.current_profile_id()
    )
  );

alter publication supabase_realtime add table public.view_once_views;
alter table public.view_once_views replica identity full;
