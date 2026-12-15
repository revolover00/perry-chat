-- Phase 3 · schedule: messages queued to send later.
-- pg_cron dispatches every minute (gracefully skipped if unavailable);
-- clients also invoke dispatch_scheduled_messages() on load as a catch-up.
-- Row-level skip-locked loop keeps dispatch safe under concurrency and
-- per-row exception handling keeps one failing row from blocking the rest.

create table if not exists public.scheduled_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.profiles (id) on delete cascade,
  receiver_id uuid not null references public.profiles (id) on delete cascade,
  content text not null default '',
  message_type text not null default 'text',
  media_url text,
  scheduled_at timestamptz not null,
  sent_at timestamptz,
  created_at timestamptz not null default now(),
  check (scheduled_at > created_at)
);

alter table public.scheduled_messages enable row level security;

create policy scheduled_messages_select_own
  on public.scheduled_messages for select to authenticated
  using (sender_id = public.current_profile_id());

create policy scheduled_messages_insert_own
  on public.scheduled_messages for insert to authenticated
  with check (
    sender_id = public.current_profile_id()
    AND receiver_id <> public.current_profile_id()
    AND sent_at IS NULL
  );

create policy scheduled_messages_delete_own
  on public.scheduled_messages for delete to authenticated
  using (sender_id = public.current_profile_id() AND sent_at IS NULL);

create index if not exists scheduled_messages_due_idx
  on public.scheduled_messages (scheduled_at)
  where sent_at is null;

create or replace function public.dispatch_scheduled_messages()
returns integer
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  r record;
  n integer := 0;
begin
  for r in
    select id, sender_id, receiver_id, content, message_type, media_url
    from public.scheduled_messages
    where sent_at IS NULL AND scheduled_at <= now()
    order by scheduled_at
    for update skip locked
  loop
    begin
      insert into public.messages (sender_id, receiver_id, content, message_type, media_url)
      values (r.sender_id, r.receiver_id, r.content, r.message_type, r.media_url);
      update public.scheduled_messages set sent_at = now() where id = r.id;
      n := n + 1;
    exception when others then
      -- leave the row for the next dispatch attempt (e.g. rate limits)
      null;
    end;
  end loop;
  return n;
end;
$$;

revoke execute on function public.dispatch_scheduled_messages() from public, anon;
grant execute on function public.dispatch_scheduled_messages() to authenticated, service_role;

-- best-effort pg_cron scheduling (no-op where pg_cron is unavailable)
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception when others then
    null;
  end;
  begin
    perform cron.schedule('perry-dispatch', '* * * * *', 'select public.dispatch_scheduled_messages()');
  exception when others then
    null;
  end;
end $$;
