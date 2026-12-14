-- Phase 3 · saved: bookmark DM messages to a personal saved list.
-- Owner-only rows, capped at 50 per profile (message-limit pattern).

create table if not exists public.saved_messages (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  message_id uuid not null references public.messages (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (profile_id, message_id)
);

alter table public.saved_messages enable row level security;

create policy saved_messages_select_own
  on public.saved_messages for select to authenticated
  using (profile_id = public.current_profile_id());

create policy saved_messages_insert_own
  on public.saved_messages for insert to authenticated
  with check (profile_id = public.current_profile_id());

create policy saved_messages_delete_own
  on public.saved_messages for delete to authenticated
  using (profile_id = public.current_profile_id());

create or replace function public.enforce_saved_message_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  select count(*) into n from public.saved_messages where profile_id = new.profile_id;
  if n >= 50 then
    raise exception 'You can save up to 50 messages' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists saved_message_limit on public.saved_messages;
create trigger saved_message_limit
  before insert on public.saved_messages
  for each row execute function public.enforce_saved_message_limit();

create index if not exists saved_messages_profile_idx
  on public.saved_messages (profile_id, created_at desc);
