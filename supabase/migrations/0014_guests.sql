-- Guests: visitors try the app before signing up, through Supabase anonymous sign-in.
-- A guest gets 1 game and a few chat turns. Signing in with Google or email later keeps the same
-- user, so the guest's game stays, and the limit rises to the usual 5 free games.

-- Chat turns answered for this user. Only guests are limited by it (see take_chat).
alter table public.profiles add column chats_used int not null default 0;

-- A new guest starts with 1 game instead of 5.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, test_limit)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    case when new.is_anonymous then 1 else 5 end
  );
  return new;
end $$;

-- A guest who signs up gets the other 4 free games and their name.
create function public.handle_guest_signed_up() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
  set test_limit = test_limit + 4,
      display_name = coalesce(new.raw_user_meta_data ->> 'full_name', new.email, display_name)
  where id = new.id;
  return new;
end $$;

create trigger on_guest_signed_up after update of is_anonymous on auth.users
for each row when (old.is_anonymous and not new.is_anonymous)
execute function public.handle_guest_signed_up();

-- Atomically takes one chat turn. Returns false when the user is already at the limit.
create function public.take_chat(p_user uuid, p_limit int) returns boolean
language sql security definer set search_path = public as $$
  update public.profiles set chats_used = chats_used + 1
  where id = p_user and chats_used < p_limit
  returning true;
$$;
revoke execute on function public.take_chat(uuid, int) from anon, authenticated, public;
grant execute on function public.take_chat(uuid, int) to service_role;

-- True while the signed-in user is a guest. Reads auth.users rather than the login token, whose
-- guest flag stays true until it refreshes after the guest signs up.
create function public.is_guest() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select u.is_anonymous from auth.users u where u.id = auth.uid()), false);
$$;
revoke execute on function public.is_guest() from anon, public;
grant execute on function public.is_guest() to authenticated;

-- Guests cannot publish games to the library.
create policy "guests cannot publish" on public.tests as restrictive for update to authenticated
using (not (select public.is_guest()));

-- Feedback and its 2 free games are for signed-up parents only, so new guests cannot collect games.
create or replace function public.send_feedback(p_rating int, p_text text) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_first boolean;
begin
  if v_user is null then raise exception 'not signed in'; end if;
  if public.is_guest() then raise exception 'guest'; end if;
  -- Lock the parent's row so two feedbacks sent at once cannot both count as the first.
  perform 1 from public.profiles where id = v_user for update;
  v_first := not exists (select 1 from public.feedback where user_id = v_user);
  insert into public.feedback (user_id, rating, text) values (v_user, p_rating, left(coalesce(p_text, ''), 2000));
  if not v_first then return 0; end if;
  update public.profiles set test_limit = test_limit + 2 where id = v_user;
  return 2;
end $$;

-- The dashboard counts sign-ups only: guests who have not signed up are left out.
create or replace function public.admin_stats(p_days int)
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
    from public.profiles pr
    where created_at >= v_since
      and not exists (select 1 from auth.users u where u.id = pr.id and u.is_anonymous)
    group by 1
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
