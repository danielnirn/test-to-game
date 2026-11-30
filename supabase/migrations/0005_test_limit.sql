-- The number of games a parent may create is now kept per parent, so a purchase can raise it.
-- Parents who already signed up keep 10; new parents get 3 free games.

alter table public.profiles add column test_limit int not null default 10;
alter table public.profiles alter column test_limit set default 3;
