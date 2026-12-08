-- The owner's dashboard (/admin): daily counts across all parents, for admins only.
-- Returns numbers only: no emails, names, games or feedback text.
--
-- After running this, add yourself as an admin (once, in the SQL Editor):
--   insert into public.admins (user_id) select id from auth.users where email = 'YOUR EMAIL';

create table public.admins (
  user_id uuid primary key references auth.users on delete cascade
);

-- No policies and no grants: only the SQL Editor and admin_stats below read it.
alter table public.admins enable row level security;
revoke all on public.admins from anon, authenticated;

-- One row per day (Israel time) for the last p_days days, today included, oldest first.
--   signups    new parents that day; made_game: how many of them have made a game since
--   tests      games saved that day (deleted games are no longer counted)
--   games      game builds taken from the daily budget (daily_usage); chats: chat turns answered
--   attempts   games a child finished
--   feedback   feedback sent; rating_sum: its stars added up
--   paid       paid orders; revenue: their amount in ILS
create function public.admin_stats(p_days int)
returns table (
  day date, signups int, made_game int, tests int, games int, chats int,
  attempts int, feedback int, rating_sum int, paid int, revenue numeric
)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_today date := (now() at time zone 'Asia/Jerusalem')::date;
  v_from date := v_today - (least(greatest(coalesce(p_days, 30), 1), 366) - 1);
  v_since timestamptz := v_from::timestamp at time zone 'Asia/Jerusalem';
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'admins only' using errcode = '42501';
  end if;

  return query
  with days as (
    select generate_series(v_from, v_today, interval '1 day')::date as day
  ),
  p as (
    select (created_at at time zone 'Asia/Jerusalem')::date as day,
           count(*)::int as n, count(*) filter (where tests_created > 0)::int as m
    from public.profiles where created_at >= v_since group by 1
  ),
  t as (
    select (created_at at time zone 'Asia/Jerusalem')::date as day, count(*)::int as n
    from public.tests where created_at >= v_since group by 1
  ),
  a as (
    select (created_at at time zone 'Asia/Jerusalem')::date as day, count(*)::int as n
    from public.attempts where created_at >= v_since group by 1
  ),
  f as (
    select (created_at at time zone 'Asia/Jerusalem')::date as day, count(*)::int as n, sum(rating)::int as s
    from public.feedback where created_at >= v_since group by 1
  ),
  b as (
    select (paid_at at time zone 'Asia/Jerusalem')::date as day, count(*)::int as n, sum(amount) as s
    from public.purchases where status = 'paid' and paid_at >= v_since group by 1
  )
  select days.day,
         coalesce(p.n, 0), coalesce(p.m, 0), coalesce(t.n, 0),
         coalesce(u.games, 0), coalesce(u.chats, 0),
         coalesce(a.n, 0), coalesce(f.n, 0), coalesce(f.s, 0),
         coalesce(b.n, 0), coalesce(b.s, 0)
  from days
  left join p on p.day = days.day
  left join t on t.day = days.day
  left join public.daily_usage u on u.day = days.day
  left join a on a.day = days.day
  left join f on f.day = days.day
  left join b on b.day = days.day
  order by days.day;
end $$;

revoke execute on function public.admin_stats(int) from public, anon;
grant execute on function public.admin_stats(int) to authenticated;
