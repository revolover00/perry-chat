-- Phase 3 · memories: "on this day" — my DM messages from this calendar day
-- in earlier years. Read-only, SECURITY DEFINER (caller's rows only are
-- returned by the WHERE clause; no cross-user exposure).

create or replace function public.memories_on(_day integer, _month integer)
returns table (
  message_id uuid,
  peer_id uuid,
  content text,
  message_type text,
  media_url text,
  sent_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    m.id as message_id,
    case when m.sender_id = public.current_profile_id()
         then m.receiver_id else m.sender_id end as peer_id,
    m.content,
    m.message_type,
    m.media_url,
    m.created_at as sent_at
  from public.messages m
  where (m.sender_id = public.current_profile_id() or m.receiver_id = public.current_profile_id())
    and m.deleted_for_everyone = false
    and m.message_type in ('text', 'image', 'gif', 'sticker')
    and (m.expires_at is null or m.expires_at > now())
    and extract(day from m.created_at) = _day
    and extract(month from m.created_at) = _month
    and date_trunc('year', m.created_at) < date_trunc('year', now())
  order by m.created_at desc
  limit 50;
$$;

revoke execute on function public.memories_on(integer, integer) from public, anon;
grant execute on function public.memories_on(integer, integer) to authenticated, service_role;
