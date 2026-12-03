-- Games cost less to make since the AI writes only the content, so new parents get 5 free games
-- instead of 3. Parents who still have the old free 3 get 5 too; larger limits stay as they are.

alter table public.profiles alter column test_limit set default 5;
update public.profiles set test_limit = 5 where test_limit = 3;
