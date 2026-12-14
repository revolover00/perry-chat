-- Phase 3 · report: user reports (immutable log, reporter-owned visibility).

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  reason text not null,
  details text,
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_id)
);

alter table public.reports enable row level security;

create policy reports_select_own
  on public.reports for select to authenticated
  using (reporter_id = public.current_profile_id());

create policy reports_insert_own
  on public.reports for insert to authenticated
  with check (
    reporter_id = public.current_profile_id()
    AND reported_id <> public.current_profile_id()
  );

-- rate limit: 10 reports per reporter per day (message-limit pattern)
create or replace function public.enforce_report_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  n integer;
begin
  select count(*) into n
  from public.reports
  where reporter_id = new.reporter_id
    and created_at > now() - interval '1 day';
  if n >= 10 then
    raise exception 'You can send up to 10 reports per day' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger if exists report_rate_limit on public.reports;
create trigger report_rate_limit
  before insert on public.reports
  for each row execute function public.enforce_report_limit();

create index if not exists reports_reporter_idx on public.reports (reporter_id, created_at desc);
create index if not exists reports_reported_idx on public.reports (reported_id, created_at desc);
