-- Steps inside a plan, such as the bag, lunch and shoes for a school morning.
--
--   * An event or activity keeps its steps with it, so they are saved, copied
--     and brought back together with the rest of the plan.
--   * Ticks are kept for each day, so a plan that repeats starts fresh.
--   * Whoever may change the plan ticks its steps, and so do the people on it.
--     An event with nobody picked is for the whole household.

create function private.are_sane_steps(steps text[]) returns boolean
language sql immutable set search_path = '' as $$
  select cardinality(steps) <= 20
    and coalesce(array_ndims(steps), 1) = 1
    and not exists (select 1 from unnest(steps) as step where step is null or char_length(btrim(step)) not between 1 and 80);
$$;
revoke all on function private.are_sane_steps(text[]) from public, anon;
grant execute on function private.are_sane_steps(text[]) to authenticated, service_role;

alter table public.events
  add column steps text[] not null default '{}' constraint events_steps check (private.are_sane_steps(steps));
alter table public.activities
  add column steps text[] not null default '{}' constraint activities_steps check (private.are_sane_steps(steps));

create table public.plan_checks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  event_id uuid references public.events (id) on delete cascade,
  activity_id uuid references public.activities (id) on delete cascade,
  on_date date not null check (private.is_sane_date(on_date)), -- the day the plan starts
  step text not null,
  done_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  check (num_nonnulls(event_id, activity_id) = 1),
  unique (event_id, on_date, step),
  unique (activity_id, on_date, step)
);
create index plan_checks_household_idx on public.plan_checks (household_id, on_date);
create index plan_checks_done_by_idx on public.plan_checks (done_by) where done_by is not null;

-- A tick is for a step the plan has, in the plan's household, by whoever ticks it.
create function private.guard_plan_check() returns trigger
language plpgsql set search_path = '' as $$
begin
  if not exists (
       select 1 from public.events e
        where e.id = new.event_id and e.household_id = new.household_id and new.step = any (e.steps)
       union all
       select 1 from public.activities a
        where a.id = new.activity_id and a.household_id = new.household_id and new.step = any (a.steps)
     ) then
    raise exception 'That step is no longer part of the plan' using errcode = 'check_violation';
  end if;
  if current_user in ('authenticated', 'anon') then
    new.done_by := private.my_member_id(new.household_id);
  end if;
  return new;
end;
$$;
grant execute on function private.guard_plan_check() to authenticated;
create trigger plan_checks_guard before insert on public.plan_checks
  for each row execute function private.guard_plan_check();

create function private.ticks_plan(event uuid, activity uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.events e
     where e.id = event
       and (private.can(e.household_id, 'calendar', 'edit')
            or (private.can(e.household_id, 'calendar', 'own')
                and (cardinality(e.member_ids) = 0 or private.in_event(e.household_id, e.member_ids))))
    union all
    select 1 from public.activities a
     where a.id = activity
       and (private.can(a.household_id, 'schedules', 'edit')
            or (private.can(a.household_id, 'schedules', 'own')
                and (private.is_self(a.member_id) or (a.helper_member_id is not null and private.is_self(a.helper_member_id)))))
  );
$$;
revoke all on function private.ticks_plan(uuid, uuid) from public, anon;
grant execute on function private.ticks_plan(uuid, uuid) to authenticated;

alter table public.plan_checks enable row level security;

-- Whoever sees the plan sees its ticks: these two reads follow the plan's own rules.
create policy "ticks show with their plan" on public.plan_checks
  for select to authenticated
  using (exists (select 1 from public.events e where e.id = event_id)
         or exists (select 1 from public.activities a where a.id = activity_id));
create policy "people on a plan tick its steps" on public.plan_checks
  for insert to authenticated with check (private.ticks_plan(event_id, activity_id));
create policy "people on a plan untick its steps" on public.plan_checks
  for delete to authenticated using (private.ticks_plan(event_id, activity_id));

alter table public.plan_checks replica identity full;
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.plan_checks;
  end if;
end $$;
