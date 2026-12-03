-- Parents' feedback on the app: 1-5 stars and optional words. Parents can only add their own;
-- reading it is for the app owner, in the Supabase dashboard.

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  rating int not null check (rating between 1 and 5),
  text text not null default '' check (char_length(text) <= 2000),
  created_at timestamptz not null default now()
);

alter table public.feedback enable row level security;

create policy "parents add their own feedback" on public.feedback for insert with check (user_id = auth.uid());
grant insert (rating, text) on public.feedback to authenticated;
