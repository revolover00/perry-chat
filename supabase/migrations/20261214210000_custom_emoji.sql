-- Phase 2 · custom emoji: personal image emoji used as reactions.
-- The reaction row stores the image URL directly (emoji column is TEXT),
-- so rendering never needs this table — it only manages ownership.

create table if not exists public.custom_emoji (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles (id) on delete cascade,
  url text not null,
  created_at timestamptz not null default now(),
  unique (profile_id, url)
);

alter table public.custom_emoji enable row level security;

create policy custom_emoji_select_own
  on public.custom_emoji for select to authenticated
  using (profile_id = public.current_profile_id());

create policy custom_emoji_insert_own
  on public.custom_emoji for insert to authenticated
  with check (profile_id = public.current_profile_id());

create policy custom_emoji_delete_own
  on public.custom_emoji for delete to authenticated
  using (profile_id = public.current_profile_id());

-- cap: 12 custom emoji per profile (message-limit pattern)
create or replace function public.enforce_custom_emoji_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  select count(*) into n from public.custom_emoji where profile_id = new.profile_id;
  if n >= 12 then
    raise exception 'You can keep up to 12 custom emoji' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists custom_emoji_limit on public.custom_emoji;
create trigger custom_emoji_limit
  before insert on public.custom_emoji
  for each row execute function public.enforce_custom_emoji_limit();

create index if not exists custom_emoji_profile_idx on public.custom_emoji (profile_id, created_at);
