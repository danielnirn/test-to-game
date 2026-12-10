-- Games parents open from the shared library, and the dashboard's view of them and of feedback.
-- Answers "does the library stand in for buying?" and shows every feedback's words, to admins only.

-- One row each time a parent opens someone else's game: from the library tab ('library'),
-- or when the chat suggests a library game instead of building one ('suggested').
-- game_id is text because built-in games have ids like 'builtin-...'.
create table public.library_plays (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  game_id text not null check (char_length(game_id) <= 100),
  source text not null default 'library' check (source in ('library', 'suggested')),
  created_at timestamptz not null default now()
);
create index library_plays_created_idx on public.library_plays (created_at);

alter table public.library_plays enable row level security;
-- A parent's own games are not counted.
create policy "parents log their own plays" on public.library_plays for insert with check (
  user_id = auth.uid()
  and not exists (select 1 from public.tests t where t.id::text = game_id and t.owner_id = auth.uid())
);
grant insert (game_id, source) on public.library_plays to authenticated;

-- For the last p_days days (Israel time), as one JSON object:
--   daily     [{day, opens, suggested}] one entry per day, oldest first
--   library   {parents, buyers, out_of_games}: parents who opened a library game in the period,
--             how many of them have ever paid, and how many have used up their games
--   top       [{game_id, title, opens}] the 10 most opened games (title null for built-in games)
--   feedback  [{rating, text, created_at}] every feedback in the period, newest first
create function public.admin_extras(p_days int) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Asia/Jerusalem')::date;
  v_from date := v_today - (least(greatest(coalesce(p_days, 30), 1), 366) - 1);
  v_since timestamptz := v_from::timestamp at time zone 'Asia/Jerusalem';
begin
  if not exists (select 1 from public.admins a where a.user_id = auth.uid()) then
    raise exception 'admins only' using errcode = '42501';
  end if;

  return jsonb_build_object(
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'opens', coalesce(x.opens, 0), 'suggested', coalesce(x.suggested, 0)) order by d.day), '[]')
      from (select generate_series(v_from, v_today, interval '1 day')::date as day) d
      left join (
        select (created_at at time zone 'Asia/Jerusalem')::date as day,
               count(*) as opens, count(*) filter (where source = 'suggested') as suggested
        from public.library_plays where created_at >= v_since group by 1
      ) x on x.day = d.day
    ),
    'library', (
      select jsonb_build_object(
        'parents', count(*),
        'buyers', count(*) filter (where exists (select 1 from public.purchases b where b.user_id = u.user_id and b.status = 'paid')),
        'out_of_games', count(*) filter (where p.tests_created >= p.test_limit)
      )
      from (select distinct user_id from public.library_plays where created_at >= v_since) u
      left join public.profiles p on p.id = u.user_id
    ),
    'top', (
      select coalesce(jsonb_agg(jsonb_build_object('game_id', g.game_id, 'title', t.title, 'opens', g.opens) order by g.opens desc), '[]')
      from (
        select game_id, count(*) as opens from public.library_plays
        where created_at >= v_since group by 1 order by 2 desc limit 10
      ) g
      left join public.tests t on t.id::text = g.game_id
    ),
    'feedback', (
      select coalesce(jsonb_agg(jsonb_build_object('rating', f.rating, 'text', f.text, 'created_at', f.created_at) order by f.created_at desc), '[]')
      from public.feedback f where f.created_at >= v_since
    )
  );
end $$;

revoke execute on function public.admin_extras(int) from public, anon;
grant execute on function public.admin_extras(int) to authenticated;
