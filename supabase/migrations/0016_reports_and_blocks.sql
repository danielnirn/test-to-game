-- Moderation of the shared library, and deleting an account completely.
--
-- A parent can report a game another parent published, and can hide every game of a parent.
-- Either one hides the game from that parent's library at once (the app filters by these rows).
-- After 3 reports from different signed-up parents, the game leaves the library for everyone and its
-- owner cannot publish it again until the app owner clears removed_by_reports in the Supabase
-- dashboard (Table Editor -> tests) after looking at it.
-- Reading reports is for the app owner, in the dashboard (Table Editor -> test_reports).
--
-- Safe to run where an earlier version of this file (0011 of the app-store-ios branch) already ran.

create table if not exists public.test_reports (
  test_id uuid not null references public.tests on delete cascade,
  reporter_id uuid not null default auth.uid() references auth.users on delete cascade,
  reason text not null default '' check (char_length(reason) <= 500),
  created_at timestamptz not null default now(),
  primary key (test_id, reporter_id)
);
create index if not exists test_reports_created_idx on public.test_reports (created_at desc);

alter table public.test_reports enable row level security;

-- Only games in the library, only someone else's, and only as yourself.
drop policy if exists "report a published game of another parent" on public.test_reports;
create policy "report a published game of another parent" on public.test_reports for insert with check (
  reporter_id = auth.uid()
  and exists (select 1 from public.tests t where t.id = test_id and t.is_public and t.owner_id <> auth.uid())
);
drop policy if exists "see what I reported" on public.test_reports;
create policy "see what I reported" on public.test_reports for select using (reporter_id = auth.uid());
grant select, insert (test_id, reason) on public.test_reports to authenticated;

create table if not exists public.blocked_parents (
  blocker_id uuid not null default auth.uid() references auth.users on delete cascade,
  blocked_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

alter table public.blocked_parents enable row level security;

drop policy if exists "block as myself" on public.blocked_parents;
create policy "block as myself" on public.blocked_parents for insert with check (blocker_id = auth.uid());
drop policy if exists "see whom I blocked" on public.blocked_parents;
create policy "see whom I blocked" on public.blocked_parents for select using (blocker_id = auth.uid());
drop policy if exists "unblock" on public.blocked_parents;
create policy "unblock" on public.blocked_parents for delete using (blocker_id = auth.uid());
grant select, delete, insert (blocked_id) on public.blocked_parents to authenticated;

-- Taking a game out of the library after enough reports.
alter table public.tests add column if not exists removed_by_reports boolean not null default false;

-- Guests can report, which hides the game for them and shows in the table, but their reports do not
-- count here: anyone can become a guest again and again, and so remove any game alone.
create or replace function public.remove_reported_game() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  reports_to_remove constant int := 3;
begin
  if (
    select count(*) from public.test_reports r
    join auth.users u on u.id = r.reporter_id
    where r.test_id = new.test_id and not coalesce(u.is_anonymous, false)
  ) >= reports_to_remove then
    update public.tests set is_public = false, removed_by_reports = true where id = new.test_id;
  end if;
  return new;
end;
$$;

drop trigger if exists remove_reported_game on public.test_reports;
create trigger remove_reported_game after insert on public.test_reports
  for each row execute function public.remove_reported_game();

-- The owner may switch publishing off and on as before, but not back on for a removed game.
create or replace function public.keep_removed_game_private() returns trigger
language plpgsql as $$
begin
  if new.is_public and new.removed_by_reports then
    raise exception 'המשחק הוסר מהמאגר הכללי בעקבות דיווחים, ולכן אי אפשר לפרסם אותו שוב.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists keep_removed_game_private on public.tests;
create trigger keep_removed_game_private before update of is_public on public.tests
  for each row execute function public.keep_removed_game_private();

-- Deleting an account deletes its rows everywhere by cascade, except page_views, which keeps the user's id
-- as text with no link to auth.users. So it is cleared here, when the profile goes.
create or replace function public.forget_page_views() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.page_views where visitor = old.id::text;
  return old;
end;
$$;

drop trigger if exists forget_page_views on public.profiles;
create trigger forget_page_views after delete on public.profiles
  for each row execute function public.forget_page_views();
