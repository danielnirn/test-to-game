-- Game packs bought with PayPal. The paypal function records an order when the parent starts paying,
-- and after PayPal confirms the payment, credit_purchase adds the pack's games to the parent's limit,
-- once per order.

create table public.purchases (
  order_id text primary key,
  user_id uuid not null references auth.users on delete cascade,
  pack text not null,
  tests int not null check (tests > 0),
  amount numeric(10, 2) not null,
  currency text not null default 'ILS',
  status text not null default 'pending' check (status in ('pending', 'paid')),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create index purchases_user_idx on public.purchases (user_id, created_at desc);

alter table public.purchases enable row level security;
create policy "own purchases" on public.purchases for select using (user_id = auth.uid());
grant select on public.purchases to authenticated;
grant select, insert, update on public.purchases to service_role;

-- Marks a pending order paid and adds its games. Returns the games added, or 0 if it was already credited.
create function public.credit_purchase(p_order_id text) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid;
  v_tests int;
begin
  update public.purchases set status = 'paid', paid_at = now()
  where order_id = p_order_id and status = 'pending'
  returning user_id, tests into v_user, v_tests;
  if v_user is null then return 0; end if;
  update public.profiles set test_limit = test_limit + v_tests where id = v_user;
  return v_tests;
end $$;
revoke execute on function public.credit_purchase(text) from public, anon, authenticated;
grant execute on function public.credit_purchase(text) to service_role;
