-- Gap migration: message_pins exists in the live schema (types.ts) but was
-- created outside the migration history. Fresh hydrates need it for DM pins.

create table public.message_pins (
  message_id uuid primary key references public.messages (id) on delete cascade,
  pair_key text not null,
  pinned_by uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

comment on table public.message_pins is
  'One pinned message per message (1:1 with messages), scoped to a DM pair_key.';

-- Derive pair_key from the message participants and enforce the 3-pin cap.
-- The UI matches the literal "pin_limit" in the error message to toast it.
create or replace function public.message_pins_before_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_sender uuid;
  v_receiver uuid;
  v_key text;
  v_count integer;
begin
  select sender_id, receiver_id into v_sender, v_receiver
  from public.messages where id = new.message_id;

  if not found then
    raise exception 'message_not_found';
  end if;

  if new.pinned_by is distinct from v_sender and new.pinned_by is distinct from v_receiver then
    raise exception 'not_a_pair_member';
  end if;

  if v_sender::text < v_receiver::text then
    v_key := v_sender::text || ':' || v_receiver::text;
  else
    v_key := v_receiver::text || ':' || v_sender::text;
  end if;

  select count(*) into v_count from public.message_pins where pair_key = v_key;
  if v_count >= 3 then
    raise exception 'pin_limit (3)';
  end if;

  new.pair_key := v_key;
  return new;
end;
$$;

drop trigger if exists message_pins_before_insert on public.message_pins;
create trigger message_pins_before_insert
  before insert on public.message_pins
  for each row execute function public.message_pins_before_insert();

alter table public.message_pins enable row level security;

drop policy if exists "pins_select" on public.message_pins;
create policy "pins_select"
  on public.message_pins for select
  using ((select public.current_profile_id())::text = any (string_to_array(pair_key, ':')));

drop policy if exists "pins_insert" on public.message_pins;
create policy "pins_insert"
  on public.message_pins for insert
  with check (
    pinned_by = (select public.current_profile_id())
    and (select public.current_profile_id())::text = any (string_to_array(pair_key, ':'))
  );

drop policy if exists "pins_delete" on public.message_pins;
create policy "pins_delete"
  on public.message_pins for delete
  using ((select public.current_profile_id())::text = any (string_to_array(pair_key, ':')));

grant select, insert, delete on public.message_pins to authenticated;
grant all on public.message_pins to service_role;

-- Realtime for live pin/unpin sync in the pins sheet.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_pins'
  ) then
    execute 'alter publication supabase_realtime add table public.message_pins';
  end if;
end;
$$;
