-- Plans every phone can read.
--
-- The app only writes sensible dates and repeats, but someone who may edit
-- plans can also write to the API directly. A repeat with a huge interval, or
-- an endless date, froze the app for everyone in their household. The app now
-- copes with those, and the database no longer takes them.
--
-- "not valid" leaves rows that are there already alone.

create function private.is_sane_time(t timestamptz) returns boolean
language sql immutable set search_path = '' as $$
  select t is null or (t >= '1900-01-01 00:00+00'::timestamptz and t < '2200-01-02 00:00+00'::timestamptz);
$$;
create function private.is_sane_date(d date) returns boolean
language sql immutable set search_path = '' as $$
  select d is null or (d >= '1900-01-01'::date and d < '2200-01-01'::date);
$$;
create function private.is_sane_repeat(rule text) returns boolean
language sql immutable set search_path = '' as $$
  select rule is null or (length(rule) <= 200
    and rule ~* '^(RRULE:)?FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)(;[A-Z]+=[A-Z0-9,+-]+)*$'
    and rule !~* 'INTERVAL=(?![1-9][0-9]{0,2}(;|$))');
$$;
revoke all on function private.is_sane_time(timestamptz), private.is_sane_date(date), private.is_sane_repeat(text) from public, anon;
grant execute on function private.is_sane_time(timestamptz), private.is_sane_date(date), private.is_sane_repeat(text) to authenticated, service_role;

alter table public.events
  add constraint events_times check (private.is_sane_time(starts_at) and private.is_sane_time(ends_at)) not valid,
  add constraint events_repeat check (private.is_sane_repeat(repeat_rule)) not valid;
alter table public.activities
  add constraint activities_times check (private.is_sane_time(starts_at) and private.is_sane_time(ends_at)) not valid,
  add constraint activities_repeat check (private.is_sane_repeat(repeat_rule)) not valid,
  add constraint activities_text check (length(place) <= 5000 and length(notes) <= 5000) not valid;
alter table public.tasks
  add constraint tasks_due check (private.is_sane_date(due_on)) not valid;
alter table public.members
  add constraint members_birthday check (private.is_sane_date(birthday)) not valid;
-- Pay is worked out minute by minute, so an entry can't go on for years.
alter table public.work_entries
  add constraint work_entries_times check (private.is_sane_time(starts_at) and private.is_sane_time(ends_at) and ends_at <= starts_at + interval '7 days') not valid,
  add constraint work_entries_text check (length(notes) <= 5000) not valid;
alter table public.workouts
  add constraint workouts_times check (private.is_sane_time(starts_at) and private.is_sane_time(ends_at)) not valid;
alter table public.regular_shifts
  add constraint regular_shifts_dates check (private.is_sane_date(starts_on) and private.is_sane_date(ends_on)) not valid;
alter table public.time_off
  add constraint time_off_dates check (private.is_sane_date(starts_on) and private.is_sane_date(ends_on)) not valid;
alter table public.challenges
  add constraint challenges_dates check (private.is_sane_date(starts_on) and private.is_sane_date(ends_on)) not valid;
alter table public.jobs
  add constraint jobs_pay_cycle_anchor check (private.is_sane_date(pay_cycle_anchor)) not valid;
alter table public.shopping_items
  add constraint shopping_items_text check (length(quantity) <= 200 and length(aisle) <= 200) not valid;

-- Regular shifts need a time zone the database knows. An unknown one would stop
-- them for the whole household, so the one from before stays, or UTC at first.
create function private.known_time_zone() returns trigger
language plpgsql set search_path = '' as $$
begin
  perform now() at time zone new.time_zone;
  return new;
exception when invalid_parameter_value then
  new.time_zone := case when tg_op = 'UPDATE' then old.time_zone else 'UTC' end;
  return new;
end;
$$;
revoke all on function private.known_time_zone() from public, anon;
grant execute on function private.known_time_zone() to authenticated;
create trigger households_time_zone before insert or update of time_zone on public.households
  for each row execute function private.known_time_zone();

-- The shopping list says who added an item, so nobody can put in another person's name.
create function private.sign_shopping_item() returns trigger
language plpgsql set search_path = '' as $$
begin
  if auth.uid() is not null then
    new.added_by := private.my_member_id(new.household_id);
  end if;
  return new;
end;
$$;
revoke all on function private.sign_shopping_item() from public, anon;
grant execute on function private.sign_shopping_item() to authenticated;
create trigger shopping_items_added_by before insert on public.shopping_items
  for each row execute function private.sign_shopping_item();
