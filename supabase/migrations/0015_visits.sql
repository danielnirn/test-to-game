-- Statistics for the dashboard: how guests move on (made a game, signed up), and screen visits.

-- A guest's profile remembers it began as a guest, and when they signed up.
alter table public.profiles add column was_guest boolean not null default false;
alter table public.profiles add column signed_up_at timestamptz;

-- Guests from before this migration: still anonymous, or got their sign-in identity well after they arrived.
update public.profiles p set was_guest = true
from auth.users u
where u.id = p.id
  and (u.is_anonymous or exists (
    select 1 from auth.identities i where i.user_id = u.id and i.created_at > u.created_at + interval '1 minute'
  ));
update public.profiles p set signed_up_at = (select min(i.created_at) from auth.identities i where i.user_id = p.id)
where p.was_guest;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, test_limit, was_guest)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.email),
    case when new.is_anonymous then 1 else 5 end,
    coalesce(new.is_anonymous, false)
  );
  return new;
end $$;

create or replace function public.handle_guest_signed_up() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.profiles
  set test_limit = test_limit + 4,
      display_name = coalesce(new.raw_user_meta_data ->> 'full_name', new.email, display_name),
      signed_up_at = now()
  where id = new.id;
  return new;
end $$;

-- Screen visits: one row per day, screen and visitor, counting how often they opened it.
-- `visitor` is the user's id, or 'anon' for someone not signed in (children opening a game link).
create table public.page_views (
  day date not null,
  page text not null,
  visitor text not null,
  views int not null default 1,
  primary key (day, page, visitor)
);
-- No policies: only log_view writes it, and only admin_visits reads it.
alter table public.page_views enable row level security;

-- Counts one visit to a screen. Unknown screen names are ignored, so the table holds only these.
create function public.log_view(p_page text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_page is null or p_page not in ('new', 'library', 'mine', 'login', 'shop', 'play', 'kid') then return; end if;
  insert into public.page_views (day, page, visitor)
  values ((now() at time zone 'Asia/Jerusalem')::date, p_page, coalesce(auth.uid()::text, 'anon'))
  on conflict (day, page, visitor) do update set views = page_views.views + 1;
end $$;
revoke execute on function public.log_view(text) from public;
grant execute on function public.log_view(text) to anon, authenticated;

-- The dashboard's guests and visits for the last p_days days (Israel time), as JSON:
--   daily  [{day, guests, guests_made_game, guests_signed_up, visitors, views}] oldest first.
--          guests: new guests that day; of them, how many have made a game, and signed up, since.
--          visitors: signed-in people (guests too) who opened any screen; views: every screen opened.
--   pages  [{page, views, visitors}] per screen over the period. Children's link visits have no visitors.
create function public.admin_visits(p_days int) returns jsonb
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
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', d.day,
        'guests', coalesce(g.guests, 0), 'guests_made_game', coalesce(g.made_game, 0), 'guests_signed_up', coalesce(g.signed_up, 0),
        'visitors', coalesce(v.visitors, 0), 'views', coalesce(v.views, 0)
      ) order by d.day), '[]')
      from (select generate_series(v_from, v_today, interval '1 day')::date as day) d
      left join (
        select (created_at at time zone 'Asia/Jerusalem')::date as day,
               count(*) as guests,
               count(*) filter (where tests_created > 0) as made_game,
               count(*) filter (where signed_up_at is not null) as signed_up
        from public.profiles where was_guest and created_at >= v_since group by 1
      ) g on g.day = d.day
      left join (
        select day, count(distinct visitor) filter (where visitor <> 'anon') as visitors, sum(views) as views
        from public.page_views where day >= v_from group by 1
      ) v on v.day = d.day
    ),
    'pages', (
      select coalesce(jsonb_agg(jsonb_build_object('page', page, 'views', views, 'visitors', visitors) order by views desc), '[]')
      from (
        select page, sum(views) as views, count(distinct visitor) filter (where visitor <> 'anon') as visitors
        from public.page_views where day >= v_from group by 1
      ) p
    )
  );
end $$;

revoke execute on function public.admin_visits(int) from public, anon;
grant execute on function public.admin_visits(int) to authenticated;
