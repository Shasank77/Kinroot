-- Kinroot foundation schema: the tables the first release needs, with
-- row-level security on every table. Later features add their own
-- migrations (job costs, invoices, chores, fitness, tax in version 2).
--
-- Privacy model
--   * Shared with the household: members, routines, activities, events,
--     shopping. Every household member can read; adults can write; teens
--     can write rows that belong to themselves.
--   * Private to one adult: jobs, rate rules and work entries. Others in
--     the household only see busy blocks through household_busy_blocks().
--   * Per person, across households: subscriptions and Family plan groups.

create extension if not exists pgcrypto;

create schema if not exists private;
revoke all on schema private from public;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

create type public.member_kind as enum ('adult', 'teen', 'kid', 'pet', 'other');
create type public.job_kind as enum ('employer', 'client');
create type public.pay_type as enum ('hourly', 'day_rate', 'fixed_per_job');
create type public.pay_cycle as enum ('weekly', 'fortnightly', 'monthly');
create type public.rate_rule_kind as enum ('saturday', 'sunday', 'weekend', 'night', 'public_holiday', 'overtime');
create type public.work_entry_kind as enum ('shift', 'site_visit', 'client_hours');
create type public.work_entry_status as enum ('planned', 'done');
create type public.work_entry_source as enum ('manual', 'clock', 'photo');
create type public.event_type as enum ('event', 'birthday', 'gathering', 'school');
create type public.calendar_provider as enum ('google', 'apple', 'outlook');
create type public.calendar_mode as enum ('read_only', 'two_way');
create type public.plan_id as enum ('free', 'plus', 'pro', 'family');
create type public.subscription_status as enum ('trialing', 'active', 'expired', 'cancelled');

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------

create function private.set_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Plans (kept in step with src/domain/plans.ts by a test)
-- ---------------------------------------------------------------------------

create table public.plan_limits (
  plan public.plan_id primary key,
  max_jobs int,          -- null = unlimited
  max_dependents int     -- null = unlimited
);

insert into public.plan_limits (plan, max_jobs, max_dependents) values
  ('free', 1, 3),
  ('plus', 5, 6),
  ('pro', null, null),
  ('family', null, null);

-- ---------------------------------------------------------------------------
-- Core: households and members
-- ---------------------------------------------------------------------------

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  time_zone text not null default 'Australia/Sydney',
  state text,            -- for public holidays, e.g. NSW
  country text not null default 'AU',
  created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.members (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid,          -- empty for dependents without a login
  name text not null check (char_length(name) between 1 and 60),
  kind public.member_kind not null,
  colour text not null default '#0F766E' check (colour ~ '^#[0-9A-Fa-f]{6}$'),
  birthday date,
  brief_time time not null default '06:00',
  brief_enabled boolean not null default true,
  time_zone text,        -- falls back to the household's
  quiet_hours_start time,
  quiet_hours_end time,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint members_login_kind check (user_id is null or kind in ('adult', 'teen')),
  constraint members_adult_has_login check (kind <> 'adult' or user_id is not null),
  unique (household_id, user_id)
);

create index members_user_idx on public.members (user_id);

create table public.household_invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  kind public.member_kind not null default 'adult' check (kind in ('adult', 'teen')),
  member_id uuid references public.members (id) on delete cascade, -- link a teen's existing profile
  created_by uuid not null default auth.uid(),
  expires_at timestamptz not null default now() + interval '7 days',
  accepted_by uuid,
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Membership checks. SECURITY DEFINER so policies on members can use them
-- without recursing into members' own policies.
create function private.is_member(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.household_id = hid and m.user_id = auth.uid() and m.archived_at is null
  );
$$;

create function private.is_adult(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.household_id = hid and m.user_id = auth.uid()
      and m.kind = 'adult' and m.archived_at is null
  );
$$;

-- True when the signed-in person is that member (an adult or a teen with a login).
create function private.is_self(mid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
    where m.id = mid and m.user_id = auth.uid() and m.archived_at is null
  );
$$;

-- Adults write anything shared; a teen writes rows about themselves.
create function private.can_write(hid uuid, mid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_adult(hid) or (mid is not null and private.is_self(mid));
$$;

-- ---------------------------------------------------------------------------
-- Billing: subscriptions and Family plan groups
-- Written only by the server (RevenueCat webhook, service role).
-- ---------------------------------------------------------------------------

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  plan public.plan_id not null,
  status public.subscription_status not null,
  store text,                         -- app_store, play_store, stripe
  revenuecat_customer_id text,
  trial_ends_at timestamptz,
  current_period_ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.family_groups (
  id uuid primary key default gen_random_uuid(),
  owner_user_id uuid not null unique,
  created_at timestamptz not null default now()
);

create table public.family_group_members (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.family_groups (id) on delete cascade,
  user_id uuid,
  invited_email text,
  invite_code text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);

-- The plan whose features and limits a person gets right now.
create function private.effective_plan(uid uuid) returns public.plan_id
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select case when s.plan = 'family' then 'pro'::public.plan_id else s.plan end
       from public.subscriptions s
      where s.user_id = uid and s.status in ('trialing', 'active')),
    (select 'pro'::public.plan_id
       from public.family_group_members fm
       join public.family_groups g on g.id = fm.group_id
       join public.subscriptions s on s.user_id = g.owner_user_id
      where fm.user_id = uid and fm.accepted_at is not null
        and s.plan = 'family' and s.status in ('trialing', 'active')
      limit 1),
    'free'::public.plan_id
  );
$$;

-- The owner counts as one of the 6 people.
create function private.enforce_family_size() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.family_group_members where group_id = new.group_id) >= 5 then
    raise exception 'A Family plan covers up to 6 people, including the owner'
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger family_group_members_size
  before insert on public.family_group_members
  for each row execute function private.enforce_family_size();

-- Dependents are shared, so the household's limit is its best adult plan.
create function private.enforce_dependent_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  best_limit int;
  unlimited boolean;
  current_count int;
begin
  if new.kind = 'adult' then
    return new;
  end if;

  select bool_or(l.max_dependents is null), max(l.max_dependents)
    into unlimited, best_limit
    from public.members m
    join public.plan_limits l on l.plan = private.effective_plan(m.user_id)
   where m.household_id = new.household_id and m.kind = 'adult' and m.archived_at is null;

  if coalesce(unlimited, false) then
    return new;
  end if;

  select count(*) into current_count
    from public.members
   where household_id = new.household_id and kind <> 'adult' and archived_at is null;

  if current_count >= coalesce(best_limit, 3) then
    raise exception 'This plan allows up to % dependents', coalesce(best_limit, 3)
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger members_dependent_limit
  before insert on public.members
  for each row execute function private.enforce_dependent_limit();

-- ---------------------------------------------------------------------------
-- Work: private to the adult who owns it
-- ---------------------------------------------------------------------------

create table public.jobs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  kind public.job_kind not null default 'employer',
  pay_type public.pay_type not null default 'hourly',
  base_rate numeric(10, 2) not null default 0 check (base_rate >= 0),
  currency char(3) not null default 'AUD',
  pay_cycle public.pay_cycle not null default 'weekly',
  pay_cycle_anchor date,                -- a day a pay period starts on
  colour text not null default '#0F766E' check (colour ~ '^#[0-9A-Fa-f]{6}$'),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index jobs_member_idx on public.jobs (member_id);

create table public.rate_rules (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.jobs (id) on delete cascade,
  kind public.rate_rule_kind not null,
  multiplier numeric(4, 2) check (multiplier > 0),
  fixed_rate numeric(10, 2) check (fixed_rate >= 0),
  night_start time,                      -- for kind = night
  night_end time,
  overtime_after_hours numeric(5, 2),    -- for kind = overtime, per day
  created_at timestamptz not null default now(),
  constraint rate_rules_value check ((multiplier is null) <> (fixed_rate is null))
);

create table public.work_entries (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  job_id uuid not null references public.jobs (id) on delete cascade,
  kind public.work_entry_kind not null default 'shift',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  break_minutes int not null default 0 check (break_minutes >= 0),
  fixed_amount numeric(10, 2) check (fixed_amount >= 0),
  status public.work_entry_status not null default 'planned',
  source public.work_entry_source not null default 'manual',
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint work_entries_order check (ends_at > starts_at)
);

create index work_entries_member_time_idx on public.work_entries (member_id, starts_at);

create function private.owns_job(jid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.jobs j join public.members m on m.id = j.member_id
    where j.id = jid and m.user_id = auth.uid()
  );
$$;

create function private.enforce_job_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  job_limit int;
  current_count int;
  owner uuid;
begin
  select user_id into owner from public.members where id = new.member_id;
  select max_jobs into job_limit from public.plan_limits where plan = private.effective_plan(owner);
  if job_limit is null then
    return new;
  end if;
  select count(*) into current_count from public.jobs
   where member_id = new.member_id and archived_at is null;
  if current_count >= job_limit then
    raise exception 'This plan allows up to % jobs or clients', job_limit
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger jobs_limit
  before insert on public.jobs
  for each row execute function private.enforce_job_limit();

-- Work entries must use the same member and household as their job.
create function private.check_work_entry_job() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (
    select 1 from public.jobs j
    where j.id = new.job_id and j.member_id = new.member_id and j.household_id = new.household_id
  ) then
    raise exception 'Work entry does not match its job' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger work_entries_job_check
  before insert or update on public.work_entries
  for each row execute function private.check_work_entry_job();

-- Busy blocks for the household timeline: times only, no pay or job names.
create function public.household_busy_blocks(hid uuid, from_ts timestamptz, to_ts timestamptz)
returns table (member_id uuid, starts_at timestamptz, ends_at timestamptz, colour text)
language sql stable security definer set search_path = '' as $$
  select w.member_id, w.starts_at, w.ends_at, m.colour
    from public.work_entries w
    join public.members m on m.id = w.member_id
   where w.household_id = hid
     and private.is_member(hid)
     and w.starts_at < to_ts and w.ends_at > from_ts
   order by w.starts_at;
$$;

-- ---------------------------------------------------------------------------
-- Family: routines, activities, events, shopping (shared)
-- ---------------------------------------------------------------------------

create table public.routines (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  days_of_week smallint[] not null default '{0,1,2,3,4,5,6}', -- 0 = Sunday
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.routine_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  routine_id uuid not null references public.routines (id) on delete cascade,
  at_time time,
  title text not null check (char_length(title) between 1 and 120),
  sort_order int not null default 0,
  helper_member_id uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.routine_checks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  routine_item_id uuid not null references public.routine_items (id) on delete cascade,
  on_date date not null,
  done_by uuid references public.members (id) on delete set null,
  done_at timestamptz not null default now(),
  unique (routine_item_id, on_date)
);

create table public.activities (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  place text,
  starts_at timestamptz not null,
  ends_at timestamptz,
  repeat_rule text,                      -- iCalendar RRULE, e.g. FREQ=WEEKLY;BYDAY=TU
  helper_member_id uuid references public.members (id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- The Kinroot calendar.
create table public.events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  type public.event_type not null default 'event',
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  repeat_rule text,
  member_ids uuid[] not null default '{}',
  remind_days_before int not null default 7 check (remind_days_before between 0 and 60),
  created_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index events_household_time_idx on public.events (household_id, starts_at);

create table public.shopping_lists (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null default 'Shopping',
  store text,
  created_at timestamptz not null default now()
);

create table public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  list_id uuid not null references public.shopping_lists (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 120),
  quantity text,
  aisle text,
  added_by uuid references public.members (id) on delete set null,
  checked_at timestamptz,
  checked_by uuid references public.members (id) on delete set null,
  is_staple boolean not null default false,
  restock_days int check (restock_days > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Calendar connections, notifications, briefs, devices
-- ---------------------------------------------------------------------------

create table public.calendar_connections (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  provider public.calendar_provider not null,
  mode public.calendar_mode not null default 'read_only',
  calendars jsonb not null default '[]',
  share_with_household boolean not null default false,
  sync_token text,
  last_synced_at timestamptz,
  created_at timestamptz not null default now()
);

-- OAuth tokens live outside the API-exposed schema; only server code reads them.
create table private.calendar_tokens (
  connection_id uuid primary key references public.calendar_connections (id) on delete cascade,
  encrypted_access_token text not null,
  encrypted_refresh_token text,
  expires_at timestamptz
);

create table public.external_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  connection_id uuid not null references public.calendar_connections (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  external_id text not null,
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  unique (connection_id, external_id)
);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members (id) on delete cascade,
  push_token text not null unique,
  platform text not null check (platform in ('ios', 'android', 'web')),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  type text not null,
  title text not null,
  body text,
  data jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.briefs (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  member_id uuid not null references public.members (id) on delete cascade,
  for_date date not null,
  content jsonb not null,
  sent_at timestamptz,
  opened_at timestamptz,
  unique (member_id, for_date)
);

create table public.public_holidays (
  id uuid primary key default gen_random_uuid(),
  country text not null default 'AU',
  state text,                           -- null = national
  on_date date not null,
  name text not null,
  unique (country, state, on_date)
);

-- ---------------------------------------------------------------------------
-- updated_at triggers
-- ---------------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array[
    'households', 'members', 'subscriptions', 'jobs', 'work_entries',
    'routines', 'activities', 'events', 'shopping_items'
  ] loop
    execute format(
      'create trigger %I_updated_at before update on public.%I for each row execute function private.set_updated_at()',
      t, t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.plan_limits enable row level security;
alter table public.households enable row level security;
alter table public.members enable row level security;
alter table public.household_invites enable row level security;
alter table public.subscriptions enable row level security;
alter table public.family_groups enable row level security;
alter table public.family_group_members enable row level security;
alter table public.jobs enable row level security;
alter table public.rate_rules enable row level security;
alter table public.work_entries enable row level security;
alter table public.routines enable row level security;
alter table public.routine_items enable row level security;
alter table public.routine_checks enable row level security;
alter table public.activities enable row level security;
alter table public.events enable row level security;
alter table public.shopping_lists enable row level security;
alter table public.shopping_items enable row level security;
alter table public.calendar_connections enable row level security;
alter table public.external_events enable row level security;
alter table public.devices enable row level security;
alter table public.notifications enable row level security;
alter table public.briefs enable row level security;
alter table public.public_holidays enable row level security;
alter table private.calendar_tokens enable row level security;

-- Reference data
create policy "anyone signed in reads plan limits" on public.plan_limits
  for select to authenticated using (true);
create policy "anyone signed in reads public holidays" on public.public_holidays
  for select to authenticated using (true);

-- Households (created through create_household)
create policy "members read their household" on public.households
  for select to authenticated using (private.is_member(id));
create policy "adults update their household" on public.households
  for update to authenticated using (private.is_adult(id)) with check (private.is_adult(id));
create policy "adults delete their household" on public.households
  for delete to authenticated using (private.is_adult(id));

-- Members
create policy "members read their household's members" on public.members
  for select to authenticated using (private.is_member(household_id));
create policy "adults add dependents" on public.members
  for insert to authenticated
  with check (private.is_adult(household_id) and kind <> 'adult' and user_id is null);
create policy "adults or the member update a member" on public.members
  for update to authenticated
  using (private.is_adult(household_id) or user_id = auth.uid())
  with check (private.is_adult(household_id) or user_id = auth.uid());
create policy "adults remove members" on public.members
  for delete to authenticated using (private.is_adult(household_id));

-- Household invites
create policy "adults manage invites" on public.household_invites
  for all to authenticated
  using (private.is_adult(household_id)) with check (private.is_adult(household_id));

-- Billing: read your own; writes come from the server only
create policy "people read their subscription" on public.subscriptions
  for select to authenticated using (user_id = auth.uid());
create policy "owner and members read the family group" on public.family_groups
  for select to authenticated
  using (owner_user_id = auth.uid() or exists (
    select 1 from public.family_group_members fm where fm.group_id = id and fm.user_id = auth.uid()));
create policy "owner manages family group members" on public.family_group_members
  for all to authenticated
  using (user_id = auth.uid() or exists (
    select 1 from public.family_groups g where g.id = group_id and g.owner_user_id = auth.uid()))
  with check (exists (
    select 1 from public.family_groups g where g.id = group_id and g.owner_user_id = auth.uid()));

-- Work: owner only
create policy "owner manages jobs" on public.jobs
  for all to authenticated
  using (private.is_self(member_id))
  with check (private.is_self(member_id) and private.is_member(household_id));
create policy "owner manages rate rules" on public.rate_rules
  for all to authenticated using (private.owns_job(job_id)) with check (private.owns_job(job_id));
create policy "owner manages work entries" on public.work_entries
  for all to authenticated
  using (private.is_self(member_id))
  with check (private.is_self(member_id));

-- Shared household tables tied to one member: read by all, written by
-- adults or that member.
create policy "household reads routines" on public.routines
  for select to authenticated using (private.is_member(household_id));
create policy "adults or self write routines" on public.routines
  for all to authenticated
  using (private.can_write(household_id, member_id))
  with check (private.can_write(household_id, member_id));

create policy "household reads routine items" on public.routine_items
  for select to authenticated using (private.is_member(household_id));
create policy "adults write routine items" on public.routine_items
  for all to authenticated
  using (private.is_adult(household_id)) with check (private.is_adult(household_id));

create policy "household reads routine checks" on public.routine_checks
  for select to authenticated using (private.is_member(household_id));
create policy "household ticks routine items" on public.routine_checks
  for all to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));

create policy "household reads activities" on public.activities
  for select to authenticated using (private.is_member(household_id));
create policy "adults or self write activities" on public.activities
  for all to authenticated
  using (private.can_write(household_id, member_id))
  with check (private.can_write(household_id, member_id));

create policy "household reads events" on public.events
  for select to authenticated using (private.is_member(household_id));
create policy "adults write events" on public.events
  for all to authenticated
  using (private.is_adult(household_id)) with check (private.is_adult(household_id));

create policy "household reads shopping lists" on public.shopping_lists
  for select to authenticated using (private.is_member(household_id));
create policy "adults manage shopping lists" on public.shopping_lists
  for all to authenticated
  using (private.is_adult(household_id)) with check (private.is_adult(household_id));

-- Everyone with a login can add and tick shopping items.
create policy "household manages shopping items" on public.shopping_items
  for all to authenticated
  using (private.is_member(household_id)) with check (private.is_member(household_id));

-- Calendar
create policy "owner manages calendar connections" on public.calendar_connections
  for all to authenticated
  using (private.is_self(member_id)) with check (private.is_self(member_id));
create policy "owner or shared reads external events" on public.external_events
  for select to authenticated
  using (private.is_self(member_id) or exists (
    select 1 from public.calendar_connections c
    where c.id = connection_id and c.share_with_household and private.is_member(c.household_id)));

-- Personal tables
create policy "owner manages devices" on public.devices
  for all to authenticated using (private.is_self(member_id)) with check (private.is_self(member_id));
create policy "owner reads and marks notifications" on public.notifications
  for select to authenticated using (private.is_self(member_id));
create policy "owner marks notifications read" on public.notifications
  for update to authenticated using (private.is_self(member_id)) with check (private.is_self(member_id));
create policy "owner reads briefs" on public.briefs
  for select to authenticated using (private.is_self(member_id));
create policy "owner marks briefs opened" on public.briefs
  for update to authenticated using (private.is_self(member_id)) with check (private.is_self(member_id));

-- ---------------------------------------------------------------------------
-- Onboarding functions
-- ---------------------------------------------------------------------------

-- Creates a household with the signed-in person as its first adult.
create function public.create_household(
  household_name text,
  display_name text,
  tz text default 'Australia/Sydney',
  household_state text default null,
  household_country text default 'AU'
) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  hid uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = 'insufficient_privilege';
  end if;
  insert into public.households (name, time_zone, state, country, created_by)
  values (household_name, tz, household_state, household_country, auth.uid())
  returning id into hid;
  insert into public.members (household_id, user_id, name, kind)
  values (hid, auth.uid(), display_name, 'adult');
  insert into public.shopping_lists (household_id) values (hid);
  return hid;
end;
$$;

-- Joins a household with an invite code from one of its adults.
create function public.join_household(invite_code text, display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.household_invites;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = 'insufficient_privilege';
  end if;
  select * into inv from public.household_invites
   where code = upper(trim(invite_code)) and accepted_at is null and expires_at > now()
   for update;
  if not found then
    raise exception 'This invite code is not valid or has expired' using errcode = 'no_data_found';
  end if;

  if inv.member_id is not null then
    update public.members set user_id = auth.uid()
     where id = inv.member_id and household_id = inv.household_id and user_id is null;
  else
    insert into public.members (household_id, user_id, name, kind)
    values (inv.household_id, auth.uid(), display_name, inv.kind);
  end if;

  update public.household_invites
     set accepted_by = auth.uid(), accepted_at = now()
   where id = inv.id;
  return inv.household_id;
end;
$$;

revoke execute on function public.create_household(text, text, text, text, text) from public, anon;
revoke execute on function public.join_household(text, text) from public, anon;
revoke execute on function public.household_busy_blocks(uuid, timestamptz, timestamptz) from public, anon;
grant execute on function public.create_household(text, text, text, text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.household_busy_blocks(uuid, timestamptz, timestamptz) to authenticated;

-- ---------------------------------------------------------------------------
-- Live sync: tables the app subscribes to
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.members, public.events, public.activities, public.routines,
      public.routine_items, public.routine_checks, public.shopping_items,
      public.work_entries, public.notifications;
  end if;
end;
$$;

-- Policies call these helpers as the signed-in person.
grant usage on schema private to authenticated;
grant execute on all functions in schema private to authenticated;
