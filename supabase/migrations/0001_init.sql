-- Parents, their generated games ("tests"), and sharing between parents.

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text,
  -- Counts every game ever generated; deleting a game does not give the quota back.
  tests_created int not null default 0,
  created_at timestamptz not null default now()
);

create table public.tests (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users on delete cascade,
  title text not null,
  subject text not null default 'other' check (subject in ('language', 'math', 'english', 'reading', 'other')),
  grade text,
  html text not null,
  is_public boolean not null default false,
  share_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_at timestamptz not null default now()
);
create index tests_owner_idx on public.tests (owner_id);
create index tests_public_idx on public.tests (is_public) where is_public;

create table public.test_shares (
  test_id uuid not null references public.tests on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  created_at timestamptz not null default now(),
  primary key (test_id, user_id)
);

-- A profile row for every new user.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', new.email));
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.tests enable row level security;
alter table public.test_shares enable row level security;

create policy "own profile" on public.profiles for select using (id = auth.uid());

create policy "own shares" on public.test_shares for select using (user_id = auth.uid());
create policy "remove own share" on public.test_shares for delete using (user_id = auth.uid());

create policy "read own, public or shared tests" on public.tests for select using (
  owner_id = auth.uid()
  or is_public
  or exists (select 1 from public.test_shares s where s.test_id = id and s.user_id = auth.uid())
);
create policy "update own tests" on public.tests for update using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "delete own tests" on public.tests for delete using (owner_id = auth.uid());

-- Games are created only by the generate-game function (service role), which enforces the quota.
-- Parents may only flip is_public, so published HTML is always what the AI generated.
revoke insert, update on public.tests from authenticated, anon;
grant update (is_public) on public.tests to authenticated;
revoke insert, update on public.profiles from authenticated, anon;
revoke insert, update on public.test_shares from authenticated, anon;

-- Redeem a share code: gives the calling parent access to the game. Returns the game id.
create function public.redeem_share(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_test public.tests;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select * into v_test from public.tests where share_code = upper(trim(p_code));
  if v_test.id is null then
    return null;
  end if;
  if v_test.owner_id <> auth.uid() then
    insert into public.test_shares (test_id, user_id) values (v_test.id, auth.uid())
    on conflict do nothing;
  end if;
  return v_test.id;
end $$;

revoke execute on function public.redeem_share(text) from anon, public;
grant execute on function public.redeem_share(text) to authenticated;

-- Atomically takes one unit of quota. Returns false when the parent is already at the limit.
create function public.take_quota(p_user uuid, p_limit int) returns boolean
language sql security definer set search_path = public as $$
  update public.profiles set tests_created = tests_created + 1
  where id = p_user and tests_created < p_limit
  returning true;
$$;

revoke execute on function public.take_quota(uuid, int) from anon, authenticated, public;
