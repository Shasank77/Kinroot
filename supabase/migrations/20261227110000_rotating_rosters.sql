-- Rotating rosters, such as 4 days on and 4 off.
--
-- A regular shift can follow a pattern of days that repeats from starts_on
-- instead of days of the week. One letter for each day: D day shift,
-- A afternoon shift, N night shift, O off. Day shifts use start_time and
-- end_time. The shifts themselves are ordinary work entries, as before.

alter table public.regular_shifts
  add column roster text,
  add column afternoon_start time,
  add column afternoon_end time,
  add column night_start time,
  add column night_end time,
  add constraint regular_shifts_roster check (
    roster is null or (
      roster ~ '^[DANO]{2,56}$' and roster ~ '[DAN]'
      and (roster !~ 'A' or (afternoon_start is not null and afternoon_end is not null))
      and (roster !~ 'N' or (night_start is not null and night_end is not null))
    )
  );

grant insert (roster, afternoon_start, afternoon_end, night_start, night_end),
      update (roster, afternoon_start, afternoon_end, night_start, night_end)
   on public.regular_shifts to authenticated;

-- As before, with the days and times of a roster.
create or replace function private.fill_regular_shift(rid uuid, from_day date) returns integer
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
             (d::date + clock.starts) at time zone tz as starts_at,
             (d::date + clock.ends + case when clock.ends <= clock.starts then interval '1 day' else interval '0' end) at time zone tz as ends_at,
             r.public_holidays <> 'work' and private.is_public_holiday(r.household_id, d::date) as holiday
        from generate_series(greatest(from_day, r.starts_on)::timestamp, least(last_day, r.ends_on)::timestamp, interval '1 day') d
       cross join lateral (select substr(r.roster, (d::date - r.starts_on) % length(r.roster) + 1, 1) as letter) pattern
       cross join lateral (
         select case pattern.letter when 'A' then r.afternoon_start when 'N' then r.night_start else r.start_time end as starts,
                case pattern.letter when 'A' then r.afternoon_end when 'N' then r.night_end else r.end_time end as ends
       ) clock
       where case
               when r.roster is not null then pattern.letter <> 'O'
               else extract(dow from d)::smallint = any (r.days_of_week)
                 and ((date_trunc('week', d)::date - date_trunc('week', r.starts_on::timestamp)::date) / 7) % r.every_weeks = 0
             end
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

drop trigger regular_shifts_changed on public.regular_shifts;
create trigger regular_shifts_changed
  after update of job_id, kind, days_of_week, every_weeks, starts_on, ends_on, start_time, end_time, break_minutes, public_holidays,
                  roster, afternoon_start, afternoon_end, night_start, night_end
  on public.regular_shifts
  for each row execute function private.regular_shift_saved();
