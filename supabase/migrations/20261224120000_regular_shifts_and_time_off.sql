-- Regular shifts, days off and holidays.
--
-- Someone with the same shifts every week sets them once. The database then
-- keeps ordinary work entries for the coming year, so everything that reads
-- work entries (the timeline, the brief, pay, sleep times) works as before,
-- and one shift can be changed or deleted without touching the others.
--
-- A shift someone doesn't work because of time off or a public holiday stays
-- as an entry with `off` set, so it comes back if their plans change, and
-- paid leave can still count as pay.

create table public.regular_shifts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  kind public.work_entry_kind not null default 'shift',
  days_of_week smallint[] not null
    check (cardinality(days_of_week) between 1 and 7 and days_of_week <@ '{0,1,2,3,4,5,6}'::smallint[]), -- 0 = Sunday
  every_weeks smallint not null default 1 check (every_weeks between 1 and 4), -- counted from the week of starts_on
  starts_on date not null,
  ends_on date,
  start_time time not null,
  end_time time not null, -- at or before the start means the next day
  break_minutes int not null default 0 check (break_minutes between 0 and 720),
  public_holidays text not null default 'work' check (public_holidays in ('work', 'paid', 'unpaid')), -- the last two are days off
  skipped date[] not null default '{}', -- single shifts the person deleted
  filled_to date,                       -- shifts exist up to this day
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint regular_shifts_order check (ends_on >= starts_on)
);
create index regular_shifts_member_idx on public.regular_shifts (member_id);
create index regular_shifts_job_idx on public.regular_shifts (job_id);

create table public.time_off (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  kind text not null default 'day_off' check (kind in ('day_off', 'holiday')),
  title text check (char_length(title) between 1 and 80), -- the family sees this
  starts_on date not null,
  ends_on date not null,
  paid boolean not null default false,                    -- the family doesn't see this
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint time_off_length check (ends_on >= starts_on and ends_on <= starts_on + 366)
);
create index time_off_household_idx on public.time_off (household_id, starts_on);
create index time_off_member_idx on public.time_off (member_id, starts_on);

alter table public.work_entries
  add column regular_shift_id uuid references public.regular_shifts (id) on delete set null,
  add column regular_on date,                          -- the day the regular shift put it on
  add column edited boolean not null default false,    -- changed by hand, so left alone when the regular shift changes
  add column off text check (off in ('paid', 'unpaid')), -- not worked
  add column time_off_id uuid references public.time_off (id) on delete set null,
  add constraint work_entries_regular_once unique (regular_shift_id, regular_on);
create index work_entries_time_off_idx on public.work_entries (time_off_id) where time_off_id is not null;

create trigger regular_shifts_updated_at before update on public.regular_shifts
  for each row execute function private.set_updated_at();
create trigger time_off_updated_at before update on public.time_off
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Access: private to their owner, like jobs and work entries
-- ---------------------------------------------------------------------------

alter table public.regular_shifts enable row level security;
alter table public.time_off enable row level security;

create policy "owner reads regular shifts" on public.regular_shifts
  for select to authenticated using (private.is_self(member_id));
create policy "owner deletes regular shifts" on public.regular_shifts
  for delete to authenticated using (private.is_self(member_id));
create policy "owner with work access adds regular shifts" on public.regular_shifts
  for insert to authenticated
  with check (private.is_self(member_id) and private.can(household_id, 'work_times', 'own'));
create policy "owner with work access changes regular shifts" on public.regular_shifts
  for update to authenticated
  using (private.is_self(member_id))
  with check (private.is_self(member_id) and private.can(household_id, 'work_times', 'own'));

create policy "owner reads time off" on public.time_off
  for select to authenticated using (private.is_self(member_id));
create policy "owner deletes time off" on public.time_off
  for delete to authenticated using (private.is_self(member_id));
create policy "owner with work access adds time off" on public.time_off
  for insert to authenticated
  with check (private.is_self(member_id) and private.can(household_id, 'work_times', 'own'));
create policy "owner with work access changes time off" on public.time_off
  for update to authenticated
  using (private.is_self(member_id))
  with check (private.is_self(member_id) and private.can(household_id, 'work_times', 'own'));

-- Whose they are, and what the server keeps track of, can't be changed by hand.
revoke insert, update on public.regular_shifts, public.time_off from authenticated;
grant insert (household_id, member_id, job_id, kind, days_of_week, every_weeks, starts_on, ends_on, start_time, end_time, break_minutes, public_holidays),
      update (job_id, kind, days_of_week, every_weeks, starts_on, ends_on, start_time, end_time, break_minutes, public_holidays)
   on public.regular_shifts to authenticated;
grant insert (household_id, member_id, kind, title, starts_on, ends_on, paid),
      update (kind, title, starts_on, ends_on, paid)
   on public.time_off to authenticated;

-- What the family sees: who is off and when, not whether it's paid.
create function public.household_time_off(hid uuid, from_day date, to_day date)
returns table (id uuid, member_id uuid, kind text, title text, starts_on date, ends_on date)
language sql stable security definer set search_path = '' as $$
  select t.id, t.member_id, t.kind, t.title, t.starts_on, t.ends_on
    from public.time_off t
    join public.members m on m.id = t.member_id
   where t.household_id = hid
     and m.archived_at is null
     and (private.can(hid, 'work_times', 'view') or private.can(hid, 'calendar', 'view') or private.is_self(t.member_id))
     and t.starts_on < to_day and t.ends_on >= from_day
   order by t.starts_on;
$$;
revoke all on function public.household_time_off(uuid, date, date) from public, anon;
grant execute on function public.household_time_off(uuid, date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Keeping the shifts there
-- ---------------------------------------------------------------------------

create trigger regular_shifts_job_check before insert or update on public.regular_shifts
  for each row execute function private.check_work_entry_job();

create function private.is_public_holiday(hid uuid, day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.households h
                   join public.public_holidays p on p.country = h.country and (p.state is null or p.state = h.state)
                  where h.id = hid and p.on_date = day);
$$;

-- Adds the shifts from a day to a year from now. Leaves out days that were
-- deleted, and times already logged for the same job, so nothing counts twice.
create function private.fill_regular_shift(rid uuid, from_day date) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  r public.regular_shifts;
  tz text;
  last_day date;
  added integer;
begin
  select * into r from public.regular_shifts where id = rid;
  select h.time_zone into tz from public.households h where h.id = r.household_id;
  last_day := (now() at time zone tz)::date + 364;

  perform set_config('kinroot.filling', 'on', true); -- see work_entry_added
  insert into public.work_entries
    (household_id, member_id, job_id, kind, starts_at, ends_at, break_minutes, regular_shift_id, regular_on, off, time_off_id)
  select r.household_id, r.member_id, r.job_id, r.kind, s.starts_at, s.ends_at, r.break_minutes, r.id, s.day,
         case when s.holiday then r.public_holidays when t.id is not null then case when t.paid then 'paid' else 'unpaid' end end,
         case when not s.holiday then t.id end
    from (
      select d::date as day,
             (d::date + r.start_time) at time zone tz as starts_at,
             (d::date + r.end_time + case when r.end_time <= r.start_time then interval '1 day' else interval '0' end) at time zone tz as ends_at,
             r.public_holidays <> 'work' and private.is_public_holiday(r.household_id, d::date) as holiday
        from generate_series(greatest(from_day, r.starts_on)::timestamp, least(last_day, r.ends_on)::timestamp, interval '1 day') d
       where extract(dow from d)::smallint = any (r.days_of_week)
         and ((date_trunc('week', d)::date - date_trunc('week', r.starts_on::timestamp)::date) / 7) % r.every_weeks = 0
         and d::date <> all (r.skipped)
    ) s
    left join public.time_off t on t.member_id = r.member_id and s.day between t.starts_on and t.ends_on
   where s.ends_at > s.starts_at -- an hour that the clocks skip
     and not exists (select 1 from public.work_entries w
                      where w.member_id = r.member_id and w.job_id = r.job_id
                        and w.starts_at < s.ends_at and w.ends_at > s.starts_at)
  on conflict on constraint work_entries_regular_once do nothing;
  get diagnostics added = row_count;
  perform set_config('kinroot.filling', '', true);

  update public.regular_shifts set filled_to = last_day where id = rid;
  return added;
end;
$$;

-- A new or changed regular shift. Changes count from today: past shifts stay,
-- and so do coming ones the person changed by hand, inside the new dates.
create function private.regular_shift_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today date;
begin
  select (now() at time zone h.time_zone)::date into today from public.households h where h.id = new.household_id;
  if tg_op = 'INSERT' then
    perform private.fill_regular_shift(new.id, greatest(new.starts_on, today - 366));
    return null;
  end if;
  delete from public.work_entries w
   where w.regular_shift_id = new.id and w.status = 'planned'
     and w.starts_at > now() and (not w.edited or w.regular_on > new.ends_on);
  perform private.fill_regular_shift(new.id,
    greatest(case when new.starts_on < old.starts_on then new.starts_on else today end, today - 366));
  return null;
end;
$$;
create trigger regular_shifts_added after insert on public.regular_shifts
  for each row execute function private.regular_shift_saved();
create trigger regular_shifts_changed
  after update of job_id, kind, days_of_week, every_weeks, starts_on, ends_on, start_time, end_time, break_minutes, public_holidays
  on public.regular_shifts
  for each row execute function private.regular_shift_saved();

-- Stopping regular shifts takes the coming ones away. Past ones stay as logged work.
create function private.regular_shift_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.work_entries w
   where w.regular_shift_id = old.id and w.status = 'planned' and w.starts_at > now();
  return old;
end;
$$;
create trigger regular_shifts_deleted before delete on public.regular_shifts
  for each row execute function private.regular_shift_deleted();

-- An archived job has no more regular shifts.
create function private.job_archived() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  today date;
begin
  select (now() at time zone h.time_zone)::date into today from public.households h where h.id = new.household_id;
  delete from public.regular_shifts where job_id = new.id and starts_on > today;
  update public.regular_shifts set ends_on = today where job_id = new.id and (ends_on is null or ends_on > today);
  return null;
end;
$$;
create trigger jobs_archived after update of archived_at on public.jobs
  for each row when (old.archived_at is null and new.archived_at is not null)
  execute function private.job_archived();

-- The app calls this when it opens, so there is always about a year ahead.
-- It covers the whole household, for someone who rarely opens the app.
create function public.top_up_shifts() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  r record;
  added integer := 0;
begin
  for r in
    select s.id, s.filled_to
      from public.regular_shifts s
      join public.households h on h.id = s.household_id
      join public.members owner on owner.id = s.member_id and owner.archived_at is null
     where exists (select 1 from public.members me
                    where me.household_id = s.household_id and me.user_id = auth.uid() and me.archived_at is null)
       and s.filled_to < (now() at time zone h.time_zone)::date + 357
       and (s.ends_on is null or s.ends_on > s.filled_to)
       for update of s skip locked
  loop
    added := added + private.fill_regular_shift(r.id, r.filled_to + 1);
  end loop;
  return added;
end;
$$;
revoke all on function public.top_up_shifts() from public, anon;
grant execute on function public.top_up_shifts() to authenticated;

-- ---------------------------------------------------------------------------
-- One shift changed by hand
-- ---------------------------------------------------------------------------

-- Depth 1 is the person's own change; deeper ones are the triggers here.
create function private.work_entry_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() > 1 then
    return new;
  end if;
  -- Which regular shift it came from doesn't change, and time off is the person's own.
  new.regular_shift_id := old.regular_shift_id;
  new.regular_on := old.regular_on;
  if new.time_off_id is distinct from old.time_off_id then
    new.time_off_id := null;
  end if;
  -- Marked as worked or moved, so they aren't off.
  if old.off is not null and (new.status = 'done' or new.starts_at <> old.starts_at or new.ends_at <> old.ends_at) then
    new.off := null;
  end if;
  if new.off is null then
    new.time_off_id := null;
  end if;
  new.edited := old.edited or (old.regular_shift_id is not null and
    (new.job_id, new.kind, new.starts_at, new.ends_at, new.break_minutes, new.fixed_amount, new.status, new.notes, new.off)
      is distinct from
    (old.job_id, old.kind, old.starts_at, old.ends_at, old.break_minutes, old.fixed_amount, old.status, old.notes, old.off));
  return new;
end;
$$;
create trigger work_entries_changed before update on public.work_entries
  for each row execute function private.work_entry_changed();

-- Entries the person adds are never part of a regular shift or time off.
create function private.work_entry_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if current_setting('kinroot.filling', true) is distinct from 'on' then
    new.regular_shift_id := null;
    new.regular_on := null;
    new.edited := false;
    new.off := null;
    new.time_off_id := null;
  end if;
  return new;
end;
$$;
create trigger work_entries_added before insert on public.work_entries
  for each row execute function private.work_entry_added();

-- Deleting one regular shift is for that day only, and it doesn't come back.
create function private.work_entry_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if pg_trigger_depth() = 1 then
    update public.regular_shifts set skipped = skipped || old.regular_on
     where id = old.regular_shift_id and old.regular_on <> all (skipped);
  end if;
  return null;
end;
$$;
create trigger work_entries_deleted after delete on public.work_entries
  for each row when (old.regular_shift_id is not null)
  execute function private.work_entry_deleted();

-- ---------------------------------------------------------------------------
-- Time off
-- ---------------------------------------------------------------------------

create function private.check_time_off() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.members m where m.id = new.member_id and m.household_id = new.household_id) then
    raise exception 'Time off does not match its owner' using errcode = 'check_violation';
  end if;
  -- Only for one's own: this runs before row-level security, so anyone else could tell the days off from the error.
  if private.is_self(new.member_id) and exists (select 1 from public.time_off t
              where t.member_id = new.member_id and t.id <> new.id
                and t.starts_on <= new.ends_on and t.ends_on >= new.starts_on) then
    raise exception 'You already have time off on some of these days. Change that one instead.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger time_off_check before insert or update of starts_on, ends_on on public.time_off
  for each row execute function private.check_time_off();

-- Planned shifts in the dates are off. After a change of dates only the new
-- days are, so a shift the person put back stays.
create function private.time_off_saved() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tz text;
  pay text := case when new.paid then 'paid' else 'unpaid' end;
begin
  select h.time_zone into tz from public.households h where h.id = new.household_id;
  if tg_op = 'UPDATE' then
    update public.work_entries w set off = null, time_off_id = null
     where w.time_off_id = new.id and (w.starts_at at time zone tz)::date not between new.starts_on and new.ends_on;
    update public.work_entries w set off = pay where w.time_off_id = new.id and w.off <> pay;
  end if;
  update public.work_entries w set off = pay, time_off_id = new.id
   where w.member_id = new.member_id and w.status = 'planned' and w.off is null
     and (w.starts_at at time zone tz)::date between new.starts_on and new.ends_on
     and (tg_op = 'INSERT' or (w.starts_at at time zone tz)::date not between old.starts_on and old.ends_on);
  return null;
end;
$$;
create trigger time_off_added after insert on public.time_off
  for each row execute function private.time_off_saved();
create trigger time_off_changed after update of starts_on, ends_on, paid on public.time_off
  for each row execute function private.time_off_saved();

create function private.time_off_deleted() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.work_entries set off = null, time_off_id = null where time_off_id = old.id;
  return old;
end;
$$;
create trigger time_off_deleted before delete on public.time_off
  for each row execute function private.time_off_deleted();

-- ---------------------------------------------------------------------------
-- Public holidays: when a household moves state, or later years are loaded
-- ---------------------------------------------------------------------------

create function private.refresh_holiday_shifts() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.work_entries w
     set off = case when private.is_public_holiday(w.household_id, w.regular_on) then r.public_holidays end
    from public.regular_shifts r
   where r.id = w.regular_shift_id and r.public_holidays <> 'work'
     and (tg_table_name = 'public_holidays' or w.household_id = new.id)
     and w.starts_at > now() and w.status = 'planned' and not w.edited and w.time_off_id is null
     and w.off is distinct from case when private.is_public_holiday(w.household_id, w.regular_on) then r.public_holidays end;
  return null;
end;
$$;
create trigger households_moved after update of state, country on public.households
  for each row when (old.state is distinct from new.state or old.country is distinct from new.country)
  execute function private.refresh_holiday_shifts();
create trigger public_holidays_loaded after insert on public.public_holidays
  for each statement execute function private.refresh_holiday_shifts();

-- ---------------------------------------------------------------------------
-- What was there before
-- ---------------------------------------------------------------------------

-- As before, without shifts the person is off for.
create or replace function public.household_busy_blocks(hid uuid, from_ts timestamptz, to_ts timestamptz)
returns table (member_id uuid, starts_at timestamptz, ends_at timestamptz, colour text)
language sql stable security definer set search_path = '' as $$
  select w.member_id, w.starts_at, w.ends_at, m.colour
    from public.work_entries w
    join public.members m on m.id = w.member_id
   where w.household_id = hid
     and w.off is null
     and m.archived_at is null
     and (private.can(hid, 'work_times', 'view') or private.is_self(w.member_id))
     and w.starts_at < to_ts and w.ends_at > from_ts
   order by w.starts_at;
$$;

-- As before, with regular shifts and time off.
create or replace function private.move_own_things(from_member uuid, to_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  hid uuid;
begin
  select m.household_id into hid from public.members m where m.id = to_member;
  -- Jobs first: a work entry has to match its job.
  update public.jobs set member_id = to_member, household_id = hid where member_id = from_member;
  update public.regular_shifts set member_id = to_member, household_id = hid where member_id = from_member;
  update public.time_off set member_id = to_member, household_id = hid where member_id = from_member;
  update public.work_entries set member_id = to_member, household_id = hid where member_id = from_member;

  -- Health rows need the settings row that says the person agreed, so that is
  -- copied first. What the new place already has stays. Removing the old one
  -- also takes back what their phone added to the old household's challenges.
  insert into public.health_settings (member_id, household_id, bedtime, sleep_minutes, mute_while_asleep, agreed_at)
  select to_member, hid, h.bedtime, h.sleep_minutes, h.mute_while_asleep, h.agreed_at
    from public.health_settings h where h.member_id = from_member
  on conflict (member_id) do nothing;
  update public.workouts set member_id = to_member, household_id = hid where member_id = from_member;
  insert into public.energy_checks (member_id, household_id, on_date, level)
  select to_member, hid, e.on_date, e.level from public.energy_checks e where e.member_id = from_member
  on conflict (member_id, on_date) do nothing;
  insert into public.habit_checks (member_id, household_id, on_date, habit)
  select to_member, hid, c.on_date, c.habit from public.habit_checks c where c.member_id = from_member
  on conflict (member_id, on_date, habit) do nothing;
  delete from public.health_settings where member_id = from_member;
end;
$$;

revoke all on function private.is_public_holiday(uuid, date), private.fill_regular_shift(uuid, date),
  private.regular_shift_saved(), private.regular_shift_deleted(), private.job_archived(),
  private.work_entry_changed(), private.work_entry_added(), private.work_entry_deleted(),
  private.check_time_off(), private.time_off_saved(), private.time_off_deleted(), private.refresh_holiday_shifts()
  from public, anon, authenticated;

-- Live sync, which needs the whole old row to report deletions.
alter table public.regular_shifts replica identity full;
alter table public.time_off replica identity full;
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.regular_shifts, public.time_off;
  end if;
end;
$$;
