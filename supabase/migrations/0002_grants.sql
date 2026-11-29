-- New Supabase projects do not grant table privileges automatically, so grant exactly what
-- the app needs. Row level security still decides which rows each parent can see.

-- Signed-in parents: read (their own / public / shared rows), delete their own, flip is_public.
grant select, delete on public.tests to authenticated;
grant update (is_public) on public.tests to authenticated;
grant select on public.profiles to authenticated;
grant select, delete on public.test_shares to authenticated;

-- The generate-game function (service role): checks the quota and saves the generated game.
grant select, insert, update, delete on public.tests, public.profiles, public.test_shares to service_role;
grant execute on function public.take_quota(uuid, int) to service_role;
