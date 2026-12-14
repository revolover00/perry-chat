-- Phase 2 · notifications: in-app notification center (bell).
-- Recipient reads own rows; actors insert rows addressed to someone else
-- (RLS forces actor_id = current profile, profile_id <> current profile).
-- A per-actor rate trigger mirrors the message-limit style.

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  actor_id uuid references public.profiles (id) on delete cascade,
  type text not null check (type in ('friend_request', 'friend_accept', 'group_invite')),
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_profile_idx
  on public.notifications (profile_id, created_at desc);

alter table public.notifications enable row level security;

drop policy if exists notifications_select_own on public.notifications;
create policy notifications_select_own
  on public.notifications for select to authenticated
  using (profile_id = (select public.current_profile_id()));

drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own
  on public.notifications for update to authenticated
  using (profile_id = (select public.current_profile_id()))
  with check (profile_id = (select public.current_profile_id()));

drop policy if exists notifications_delete_own on public.notifications;
create policy notifications_delete_own
  on public.notifications for delete to authenticated
  using (profile_id = (select public.current_profile_id()));

drop policy if exists notifications_insert_as_actor on public.notifications;
create policy notifications_insert_as_actor
  on public.notifications for insert to authenticated
  with check (
    actor_id = (select public.current_profile_id())
    and profile_id <> (select public.current_profile_id())
  );

-- Max 10 notifications per actor per minute (same guard style as messages).
create or replace function public.enforce_notification_limits()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n int;
begin
  if new.actor_id is not null then
    select count(*) into n from public.notifications
     where actor_id = new.actor_id and created_at > now() - interval '1 minute';
    if n >= 10 then
      raise exception 'Rate limit exceeded: too many notifications';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists notifications_limits on public.notifications;
create trigger notifications_limits
  before insert on public.notifications
  for each row execute function public.enforce_notification_limits();

grant select, insert, update, delete on public.notifications to authenticated;
grant all on public.notifications to service_role;

alter table public.notifications replica identity full;
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    execute 'alter publication supabase_realtime add table public.notifications';
  end if;
end;
$$;
