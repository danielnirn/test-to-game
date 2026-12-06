-- A parent's first feedback adds 2 games to their limit. Saves the feedback and returns the games
-- added: 2 the first time, 0 after that.
create function public.send_feedback(p_rating int, p_text text) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_first boolean;
begin
  if v_user is null then raise exception 'not signed in'; end if;
  -- Lock the parent's row so two feedbacks sent at once cannot both count as the first.
  perform 1 from public.profiles where id = v_user for update;
  v_first := not exists (select 1 from public.feedback where user_id = v_user);
  insert into public.feedback (user_id, rating, text) values (v_user, p_rating, left(coalesce(p_text, ''), 2000));
  if not v_first then return 0; end if;
  update public.profiles set test_limit = test_limit + 2 where id = v_user;
  return 2;
end $$;
revoke execute on function public.send_feedback(int, text) from public, anon;
grant execute on function public.send_feedback(int, text) to authenticated;
