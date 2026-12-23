-- Activity reminders: a phone notification a chosen number of minutes before
-- a calendar event, an activity or a task. Separate from the morning brief.
--
--   * Whoever makes or changes the plan sets where everyone on it starts:
--     remind and remind_minutes on the plan. Null means the app decides: on
--     for one-off plans, off for ones that repeat (src/domain/reminders.ts).
--   * Each person can then set their own in activity_reminders, also on things
--     they can only view. Theirs always wins.
--   * No minutes means each person's usual time, kept on members.
--   * Phones schedule the notifications themselves, so no push server is used.

alter table public.members
  add column reminders_enabled boolean not null default true,
  add column reminder_minutes int not null default 15 check (reminder_minutes between 0 and 1440);

comment on column public.members.reminders_enabled is 'Off silences every activity reminder for this person.';
comment on column public.members.reminder_minutes is 'The person''s usual minutes before, for reminders without their own time.';

alter table public.events
  add column remind boolean,
  add column remind_minutes int check (remind_minutes between 0 and 1440);
alter table public.activities
  add column remind boolean,
  add column remind_minutes int check (remind_minutes between 0 and 1440);
alter table public.tasks
  add column remind boolean,
  add column remind_minutes int check (remind_minutes between 0 and 1440);

-- As before, and people who can only tick a task can't change its reminder
-- for everyone.
create or replace function private.guard_task() returns trigger
language plpgsql set search_path = '' as $$
declare
  from_app boolean := current_user in ('authenticated', 'anon');
  added uuid[];
begin
  select coalesce(array_agg(distinct ref), '{}') into new.member_ids from unnest(new.member_ids) as ref;

  if tg_op = 'INSERT' then
    added := new.member_ids;
    if from_app then
      new.created_by := private.my_member_id(new.household_id);
    end if;
  else
    if new.household_id is distinct from old.household_id then
      raise exception 'A task cannot move to another household' using errcode = 'check_violation';
    end if;
    -- Someone assigned earlier may have left since; only new names are checked.
    select coalesce(array_agg(ref), '{}') into added
      from unnest(new.member_ids) as ref where ref <> all (old.member_ids);
    if from_app then
      new.created_by := old.created_by;
      if (new.title, new.notes, new.due_on, new.due_time, new.remind, new.remind_minutes)
         is distinct from (old.title, old.notes, old.due_on, old.due_time, old.remind, old.remind_minutes)
         or not (new.member_ids <@ old.member_ids and old.member_ids <@ new.member_ids) then
        if not (private.can_edit_task(old.household_id, old.created_by, old.member_ids)
                and private.can_edit_task(new.household_id, new.created_by, new.member_ids)) then
          raise exception 'You can tick this task off, but not change it' using errcode = 'insufficient_privilege';
        end if;
      end if;
    end if;
  end if;

  if not private.all_active_members(new.household_id, added) then
    raise exception 'Everyone named must be in the same household' using errcode = 'check_violation';
  end if;

  if new.done_at is null then
    new.done_by := null;
  elsif from_app then
    if tg_op = 'INSERT' or old.done_at is null then
      new.done_at := now();
      new.done_by := private.my_member_id(new.household_id);
    else
      new.done_at := old.done_at;
      new.done_by := old.done_by;
    end if;
  end if;
  return new;
end;
$$;

create table public.activity_reminders (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  event_id uuid references public.events (id) on delete cascade,
  activity_id uuid references public.activities (id) on delete cascade,
  task_id uuid references public.tasks (id) on delete cascade,
  enabled boolean not null,
  minutes_before int check (minutes_before between 0 and 1440),
  updated_at timestamptz not null default now(),
  check (num_nonnulls(event_id, activity_id, task_id) = 1),
  unique (member_id, event_id),
  unique (member_id, activity_id),
  unique (member_id, task_id)
);

create index activity_reminders_event_idx on public.activity_reminders (event_id) where event_id is not null;
create index activity_reminders_activity_idx on public.activity_reminders (activity_id) where activity_id is not null;
create index activity_reminders_task_idx on public.activity_reminders (task_id) where task_id is not null;

create trigger activity_reminders_updated_at before update on public.activity_reminders
  for each row execute function private.set_updated_at();

alter table public.activity_reminders enable row level security;

create policy "people manage their own reminders" on public.activity_reminders
  for all to authenticated
  using (private.is_self(member_id)) with check (private.is_self(member_id));

-- The person and the plan belong to the reminder's household.
create function private.guard_activity_reminder() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.members m where m.id = new.member_id and m.household_id = new.household_id)
     or (new.event_id is not null and not exists (
       select 1 from public.events e where e.id = new.event_id and e.household_id = new.household_id))
     or (new.activity_id is not null and not exists (
       select 1 from public.activities a where a.id = new.activity_id and a.household_id = new.household_id))
     or (new.task_id is not null and not exists (
       select 1 from public.tasks t where t.id = new.task_id and t.household_id = new.household_id)) then
    raise exception 'A reminder must be for something in your household' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger activity_reminders_guard before insert or update on public.activity_reminders
  for each row execute function private.guard_activity_reminder();
grant execute on function private.guard_activity_reminder() to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.activity_reminders;
  end if;
end;
$$;
