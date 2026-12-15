-- Phase 2 · shop/cosmetics/Nitro: coins, owned frames, equipped frame,
-- demo Nitro subscription (no payments — activates + grants coins once).

alter table public.profiles
  add column if not exists coins integer not null default 100,
  add column if not exists owned_items text[] not null default '{}',
  add column if not exists equipped_frame text,
  add column if not exists nitro_until timestamptz;

-- atomic purchase: deducts coins and appends the item in one statement;
-- returns false when the profile can't afford it or already owns it.
create or replace function public.purchase_item(_item text, _price integer)
returns boolean
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  ok boolean := false;
begin
  if _item is null or length(_item) < 1 or length(_item) > 64 or _price is null or _price < 0 then
    return false;
  end if;
  update public.profiles
  set coins = coins - _price,
      owned_items = array_append(owned_items, _item)
  where id = public.current_profile_id()
    and coins >= _price
    and not (_item = any(owned_items))
  returning true into ok;
  return coalesce(ok, false);
end;
$$;

revoke execute on function public.purchase_item(text, integer) from public, anon;
grant execute on function public.purchase_item(text, integer) to authenticated;

-- demo Nitro: extends by 30 days and grants 500 coins ONLY when inactive.
create or replace function public.activate_nitro()
returns timestamptz
language plpgsql
volatile
security definer
set search_path = public
as $$
declare
  until timestamptz;
begin
  update public.profiles
  set nitro_until = greatest(coalesce(nitro_until, now()), now()) + interval '30 days',
      coins = coins + 500
  where id = public.current_profile_id()
    and (nitro_until is null or nitro_until < now())
  returning nitro_until into until;

  if until is null then
    select nitro_until into until from public.profiles where id = public.current_profile_id();
  end if;
  return until;
end;
$$;

revoke execute on function public.activate_nitro() from public, anon;
grant execute on function public.activate_nitro() to authenticated;
