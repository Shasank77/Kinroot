-- Live sync only heard about things being added or changed. Realtime can match
-- a deleted row to a household only when Postgres keeps the whole old row, so
-- on the family's other phones a removed shopping item stayed, and an unticked
-- routine step stayed ticked, until the page was loaded again.
--
-- With row-level security on, Realtime still sends only the row's id.

alter table public.shopping_items replica identity full;
alter table public.routine_checks replica identity full;
alter table public.routine_items replica identity full;
alter table public.routines replica identity full;
alter table public.tasks replica identity full;
alter table public.notifications replica identity full;
alter table public.events replica identity full;
alter table public.activities replica identity full;
alter table public.activity_reminders replica identity full;
alter table public.members replica identity full;
alter table public.challenges replica identity full;
alter table public.challenge_minutes replica identity full;
alter table public.work_entries replica identity full;
