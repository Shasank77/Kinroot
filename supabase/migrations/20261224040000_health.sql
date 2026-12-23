-- My Health: workouts, an energy tap, daily habits and a sleep window.
--
-- Health details are the most private thing in Kinroot. Every table here is
-- readable and writable only by the person it is about. The primary account
-- holder has no way in, and Manage users has no level for it. It is for
-- adults; nothing here holds weight, calories or body measurements.
--
-- A health_settings row is made when the person turns My Health on, so it
-- also records when they agreed. Nothing can be saved without it.

create function private.is_self_adult(mid uuid, hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
     where m.id = mid and m.household_id = hid and m.user_id = auth.uid()
       and m.kind = 'adult' and m.archived_at is null
  );
$$;

create table public.health_settings (
  member_id uuid primary key references public.members (id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  bedtime time not null default '22:30',
  sleep_minutes int not null default 480 check (sleep_minutes between 240 and 720),
  mute_while_asleep boolean not null default false,
  agreed_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workouts (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.health_settings (member_id) on delete cascade,
  title text not null check (char_length(title) between 1 and 80),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  done_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint workouts_length check (ends_at > starts_at and ends_at <= starts_at + interval '12 hours')
);
create index workouts_member_time_idx on public.workouts (member_id, starts_at);

create table public.energy_checks (
  member_id uuid not null references public.health_settings (member_id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  on_date date not null,
  level text not null check (level in ('high', 'steady', 'low')),
  primary key (member_id, on_date)
);

create table public.habit_checks (
  member_id uuid not null references public.health_settings (member_id) on delete cascade,
  household_id uuid not null references public.households (id) on delete cascade,
  on_date date not null,
  habit text not null check (habit in ('water', 'stretch', 'sleep')),
  primary key (member_id, on_date, habit)
);

-- When not to send pushes: the coming sleep windows, worked out by the app
-- from the person's shifts. Only kept while muting is on.
create table public.quiet_windows (
  member_id uuid not null references public.health_settings (member_id) on delete cascade,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  primary key (member_id, starts_at),
  constraint quiet_windows_length check (ends_at > starts_at and ends_at <= starts_at + interval '12 hours')
);

create trigger health_settings_updated_at before update on public.health_settings
  for each row execute function private.set_updated_at();
create trigger workouts_updated_at before update on public.workouts
  for each row execute function private.set_updated_at();

alter table public.health_settings enable row level security;
alter table public.workouts enable row level security;
alter table public.energy_checks enable row level security;
alter table public.habit_checks enable row level security;
alter table public.quiet_windows enable row level security;

create policy "only the person" on public.health_settings for all to authenticated
  using (private.is_self(member_id)) with check (private.is_self_adult(member_id, household_id));
create policy "only the person" on public.workouts for all to authenticated
  using (private.is_self(member_id)) with check (private.is_self_adult(member_id, household_id));
create policy "only the person" on public.energy_checks for all to authenticated
  using (private.is_self(member_id)) with check (private.is_self_adult(member_id, household_id));
create policy "only the person" on public.habit_checks for all to authenticated
  using (private.is_self(member_id)) with check (private.is_self_adult(member_id, household_id));
create policy "only the person" on public.quiet_windows for all to authenticated
  using (private.is_self(member_id)) with check (private.is_self(member_id));

grant execute on function private.is_self_adult(uuid, uuid) to authenticated;

-- Swaps in a new set of windows in one step. Row-level security applies.
create function public.set_quiet_windows(mid uuid, windows jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.quiet_windows where member_id = mid;
  insert into public.quiet_windows (member_id, starts_at, ends_at)
  select mid, w.starts_at, w.ends_at
    from jsonb_to_recordset(windows) as w (starts_at timestamptz, ends_at timestamptz)
   limit 31;
end;
$$;
revoke all on function public.set_quiet_windows(uuid, jsonb) from public, anon;
grant execute on function public.set_quiet_windows(uuid, jsonb) to authenticated;

create function private.is_quiet_now(mid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.quiet_windows q
     where q.member_id = mid and now() >= q.starts_at and now() < q.ends_at);
$$;
revoke all on function private.is_quiet_now(uuid) from public, authenticated;

-- As before, and silent while the person sleeps. The notice still waits on Today.
create or replace function private.push_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  messages jsonb;
begin
  if private.is_quiet_now(new.member_id) then
    return null;
  end if;
  select jsonb_agg(jsonb_build_object(
           'to', d.push_token, 'title', new.title, 'body', new.body,
           'data', new.data, 'sound', 'default', 'channelId', 'tasks'))
    into messages
    from public.devices d
   where d.member_id = new.member_id and d.platform in ('ios', 'android');
  if messages is not null and to_regnamespace('net') is not null then
    -- pg_net queues the request and sends it after the save, so this is quick.
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := messages);
  end if;
  return null;
exception when others then
  -- A push that can't be sent must not stop the task from saving.
  raise warning 'Push not sent: %', sqlerrm;
  return null;
end;
$$;
