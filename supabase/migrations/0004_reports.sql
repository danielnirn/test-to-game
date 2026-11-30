-- Parent report: every finished game is saved as an attempt, with the result of each question,
-- so the parent who created the game can see where the child needs practice.
-- A child plays from a link that carries the game's share code, without signing in.

create table public.attempts (
  id uuid primary key default gen_random_uuid(),
  test_id uuid not null references public.tests on delete cascade,
  player_name text not null,
  score int not null,
  total int not null,
  -- [{ "q": question, "topic": skill, "correct": right on the first try, "tries": attempts }]
  answers jsonb not null default '[]',
  created_at timestamptz not null default now()
);
create index attempts_test_idx on public.attempts (test_id, created_at desc);

alter table public.attempts enable row level security;

-- Only the parent who created the game reads its results. Rows are written by submit_attempt only.
create policy "owner reads attempts" on public.attempts for select using (
  exists (select 1 from public.tests t where t.id = test_id and t.owner_id = auth.uid())
);
grant select on public.attempts to authenticated;
grant select, insert, delete on public.attempts to service_role;

-- The game behind a share code, for the child's play link (no sign-in).
create function public.game_by_code(p_code text)
returns table (id uuid, owner_id uuid, title text, subject text, grade text, html text, is_public boolean, share_code text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
  select t.id, t.owner_id, t.title, t.subject, t.grade, t.html, t.is_public, t.share_code, t.created_at
  from public.tests t where t.share_code = upper(trim(p_code));
$$;

-- Saves one finished game. Returns false when the code is unknown or the numbers make no sense.
-- Keeps the newest 200 attempts per game, so nobody can fill the table through one code.
create function public.submit_attempt(p_code text, p_name text, p_score int, p_total int, p_answers jsonb)
returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_test uuid;
begin
  select t.id into v_test from public.tests t where t.share_code = upper(trim(p_code));
  if v_test is null or p_total is null or p_score is null
     or p_total < 1 or p_total > 1000 or p_score < 0 or p_score > p_total
     or jsonb_typeof(p_answers) is distinct from 'array' or length(p_answers::text) > 20000 then
    return false;
  end if;

  insert into public.attempts (test_id, player_name, score, total, answers)
  values (v_test, coalesce(nullif(left(trim(p_name), 40), ''), 'ילד/ה'), p_score, p_total, p_answers);

  delete from public.attempts a
  where a.test_id = v_test
    and a.id not in (select b.id from public.attempts b where b.test_id = v_test order by b.created_at desc limit 200);
  return true;
end $$;

revoke execute on function public.game_by_code(text) from public;
revoke execute on function public.submit_attempt(text, text, int, int, jsonb) from public;
grant execute on function public.game_by_code(text) to anon, authenticated;
grant execute on function public.submit_attempt(text, text, int, int, jsonb) to anon, authenticated;
