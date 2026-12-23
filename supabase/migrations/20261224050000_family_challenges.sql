-- Family challenges: the household adds active minutes together towards one
-- shared goal. Only minutes are shared, never steps, sleep, weight, calories
-- or which workout it was.
--
-- Everyone in the household sees a challenge and adds their own minutes.
-- Someone with Edit for activities starts and changes challenges, and adds
-- minutes for others, such as young kids. Starting one is part of Pro.
--
-- Rows marked 'auto' come from the person's own phone, only after they turn
-- that on, and go when they delete their health data.

create table public.challenges (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 60),
  goal_minutes int not null check (goal_minutes between 10 and 100000),
  starts_on date not null,
  ends_on date not null,
  created_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint challenges_length check (ends_on >= starts_on and ends_on <= starts_on + 92),
  unique (id, household_id)
);
create index challenges_household_idx on public.challenges (household_id, ends_on);

create table public.challenge_minutes (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null,
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  on_date date not null,
  minutes int not null check (minutes between 1 and 1440),
  source text not null default 'manual' check (source in ('manual', 'auto')),
  added_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (challenge_id, household_id) references public.challenges (id, household_id) on delete cascade
);
create index challenge_minutes_challenge_idx on public.challenge_minutes (challenge_id, on_date);
create unique index challenge_minutes_auto_idx on public.challenge_minutes (challenge_id, member_id, on_date) where source = 'auto';

create trigger challenges_updated_at before update on public.challenges
  for each row execute function private.set_updated_at();

alter table public.challenges enable row level security;
alter table public.challenge_minutes enable row level security;

-- Which household a challenge belongs to can't be changed afterwards.
revoke update on public.challenges from authenticated;
grant update (title, goal_minutes, starts_on, ends_on) on public.challenges to authenticated;

create policy "household reads challenges" on public.challenges
  for select to authenticated using (private.is_member(household_id));
create policy "activity editors on Pro start challenges" on public.challenges
  for insert to authenticated
  with check (private.can(household_id, 'schedules', 'edit') and private.is_self(created_by)
              and private.effective_plan(auth.uid()) >= 'pro');
create policy "activity editors change challenges" on public.challenges
  for update to authenticated
  using (private.can(household_id, 'schedules', 'edit')) with check (private.can(household_id, 'schedules', 'edit'));
create policy "activity editors delete challenges" on public.challenges
  for delete to authenticated using (private.can(household_id, 'schedules', 'edit'));

-- The person is in the household, and the day is in the challenge and not in
-- the future (with a day's grace for time zones).
create function private.fits_challenge(cid uuid, hid uuid, mid uuid, day date) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.challenges c
      join public.members m on m.household_id = c.household_id
     where c.id = cid and c.household_id = hid and m.id = mid and m.archived_at is null and m.kind <> 'pet'
       and day between c.starts_on and c.ends_on and day <= current_date + 1);
$$;

-- Minutes from the phone need the person's own agreement to My Health.
create function private.has_health_on(mid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_self(mid) and exists (select 1 from public.health_settings h where h.member_id = mid);
$$;
grant execute on function private.fits_challenge(uuid, uuid, uuid, date), private.has_health_on(uuid) to authenticated;

create policy "household reads challenge minutes" on public.challenge_minutes
  for select to authenticated using (private.is_member(household_id));
create policy "people add their own minutes, activity editors anyone's" on public.challenge_minutes
  for insert to authenticated
  with check (private.is_self(added_by) and private.fits_challenge(challenge_id, household_id, member_id, on_date)
              and case source when 'auto' then private.has_health_on(member_id)
                  else private.is_self(member_id) or private.can(household_id, 'schedules', 'edit') end);
create policy "people delete their own minutes, activity editors anyone's" on public.challenge_minutes
  for delete to authenticated
  using (private.is_self(member_id) or private.is_self(added_by) or private.can(household_id, 'schedules', 'edit'));

-- Replaces the person's minutes from their phone for one day. Row-level
-- security applies, so it only works for themselves.
create function public.set_auto_minutes(cid uuid, mid uuid, day date, amount int) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.challenge_minutes
   where challenge_id = cid and member_id = mid and on_date = day and source = 'auto';
  if amount > 0 then
    insert into public.challenge_minutes (challenge_id, household_id, member_id, on_date, minutes, source, added_by)
    select c.id, c.household_id, mid, day, least(amount, 1440), 'auto', mid
      from public.challenges c where c.id = cid;
  end if;
end;
$$;
revoke all on function public.set_auto_minutes(uuid, uuid, date, int) from public, anon;
grant execute on function public.set_auto_minutes(uuid, uuid, date, int) to authenticated;

-- "Turn off and delete my health data" also takes back what the phone added.
create function private.delete_auto_minutes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.challenge_minutes where member_id = old.member_id and source = 'auto';
  return null;
end;
$$;
create trigger health_settings_deleted after delete on public.health_settings
  for each row execute function private.delete_auto_minutes();

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.challenges, public.challenge_minutes;
  end if;
end;
$$;
