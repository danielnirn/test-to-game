-- Feedback needs at least 5 characters of words (spaces at the ends not counted), so the 2 games
-- for a first feedback are not given for stars alone. The app checks it too.
-- "not valid" keeps older, shorter feedback as it is and checks only new feedback.
alter table public.feedback
  add constraint feedback_min_length check (char_length(btrim(text)) >= 5) not valid;
