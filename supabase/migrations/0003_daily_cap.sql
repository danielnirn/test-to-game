-- Daily cap across all parents, so a burst of use (or abuse) cannot run up the AI bill.
-- One row per day (Israel time): how many games were built and how many chat turns were answered.

create table public.daily_usage (
  day date primary key,
  games int not null default 0,
  chats int not null default 0
);

-- No policies: only the generate-game function (service role) can touch this table.
alter table public.daily_usage enable row level security;
grant select, insert, update on public.daily_usage to service_role;

-- Atomically takes one unit of today's budget for 'games' or 'chats'.
-- Returns false when today's limit for that kind is already used up.
create function public.take_daily(p_kind text, p_limit int) returns boolean
language plpgsql security definer set search_path = public as $$
declare
  v_day date := (now() at time zone 'Asia/Jerusalem')::date;
  v_ok boolean;
begin
  insert into public.daily_usage (day) values (v_day) on conflict do nothing;
  if p_kind = 'games' then
    update public.daily_usage set games = games + 1
    where day = v_day and games < p_limit returning true into v_ok;
  else
    update public.daily_usage set chats = chats + 1
    where day = v_day and chats < p_limit returning true into v_ok;
  end if;
  return coalesce(v_ok, false);
end $$;

revoke execute on function public.take_daily(text, int) from anon, authenticated, public;
grant execute on function public.take_daily(text, int) to service_role;
