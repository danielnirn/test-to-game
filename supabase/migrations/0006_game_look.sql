-- How a game looks, so "My tests" can show it: the game type (adventure / quiz) and the world
-- (space, sea, ...). Saved by the generate-game function; empty for games made before this.

alter table public.tests add column style text, add column theme text;
