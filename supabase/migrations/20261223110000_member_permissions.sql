-- The primary account holder decides, person by person and area by area,
-- what each member with a sign-in can see and change.
--
-- Areas: people, calendar, schedules (activities), routines, tasks, shopping
-- and work times. Levels, each including the ones before it:
--   none - can't see it
--   own  - sees only what is theirs (about them, or that they help with)
--   view - sees everyone's, changes nothing
--   edit - sees everyone's, and adds, changes and removes
--
-- Always allowed, whatever the levels: seeing and editing your own details
-- (name, colour, brief times). Someone who can see a routine step that is
-- theirs, or that they help with, can tick it. Anyone sees and ticks tasks
-- given to them, and may keep tasks only for themselves.
-- Never shared at any level: jobs, pay and work logs. "Work times" covers
-- only the busy times on the timeline.
--
-- members.access stays as the starting point an invite carries (Full,
-- Family or Own items); choosing one fills in every area.
--
-- Changed from before: "view" really is view only. Family members used to
-- change their own activities and tick any routine step; now that needs
-- edit on that area.

create type public.permission_level as enum ('none', 'own', 'view', 'edit');

-- What each starting point fills in. Kept in step with src/domain/access.ts by a test.
create table private.access_presets (
  access public.member_access primary key,
  people public.permission_level not null,
  calendar public.permission_level not null,
  schedules public.permission_level not null,
  routines public.permission_level not null,
  tasks public.permission_level not null,
  shopping public.permission_level not null,
  work_times public.permission_level not null
);
alter table private.access_presets enable row level security;

insert into private.access_presets (access, people, calendar, schedules, routines, tasks, shopping, work_times) values
  ('full', 'edit', 'edit', 'edit', 'edit', 'edit', 'edit', 'view'),
  ('family', 'view', 'view', 'view', 'view', 'view', 'edit', 'view'),
  ('own', 'own', 'own', 'own', 'own', 'own', 'edit', 'own');

alter table public.members
  add column can_people public.permission_level not null default 'view' check (can_people <> 'none'),
  add column can_calendar public.permission_level not null default 'view',
  add column can_schedules public.permission_level not null default 'view',
  add column can_routines public.permission_level not null default 'view',
  add column can_tasks public.permission_level not null default 'view' check (can_tasks <> 'none'),
  add column can_shopping public.permission_level not null default 'edit' check (can_shopping <> 'own'),
  add column can_work_times public.permission_level not null default 'view' check (can_work_times in ('own', 'view'));

update public.members m
   set can_people = p.people, can_calendar = p.calendar, can_schedules = p.schedules,
       can_routines = p.routines, can_tasks = p.tasks, can_shopping = p.shopping, can_work_times = p.work_times
  from private.access_presets p
 where p.access = m.access;

-- ---------------------------------------------------------------------------
-- Checks used by the policies
-- ---------------------------------------------------------------------------

-- Whether the signed-in person has at least this level in one area. The
-- primary account holder always has everything.
create function private.can(hid uuid, area text, needed public.permission_level) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce((
    select h.primary_user_id = m.user_id
        or case area
             when 'people' then m.can_people
             when 'calendar' then m.can_calendar
             when 'schedules' then m.can_schedules
             when 'routines' then m.can_routines
             when 'tasks' then m.can_tasks
             when 'shopping' then m.can_shopping
             when 'work_times' then m.can_work_times
           end >= needed
      from public.members m
      join public.households h on h.id = m.household_id
     where m.household_id = hid and m.user_id = auth.uid() and m.archived_at is null
     limit 1), false);
$$;

-- "Manages the household": may change people. Kept under its old name for
-- the household, member and invite rules that already use it.
create or replace function private.is_adult(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can(hid, 'people', 'edit');
$$;

create or replace function private.sees_routine(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.routines r
     where r.id = rid
       and (private.can(r.household_id, 'routines', 'view')
            or (private.can(r.household_id, 'routines', 'own') and private.is_self(r.member_id)))
  );
$$;

create or replace function private.sees_routine_item(iid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.routine_items i
     where i.id = iid
       and (private.sees_routine(i.routine_id)
            or (private.can(i.household_id, 'routines', 'own')
                and i.helper_member_id is not null and private.is_self(i.helper_member_id)))
  );
$$;

create function private.ticks_routine_item(iid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.routine_items i
      join public.routines r on r.id = i.routine_id
     where i.id = iid
       and (private.can(i.household_id, 'routines', 'edit')
            or (private.can(i.household_id, 'routines', 'own')
                and (private.is_self(r.member_id)
                     or (i.helper_member_id is not null and private.is_self(i.helper_member_id)))))
  );
$$;

grant execute on function private.can(uuid, text, public.permission_level), private.ticks_routine_item(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Policies, one area at a time
-- ---------------------------------------------------------------------------

-- People. (Adding, changing and removing already go through is_adult.)
drop policy "members read their household's members" on public.members;
create policy "members read their household's members" on public.members
  for select to authenticated using (private.can(household_id, 'people', 'view') or user_id = auth.uid());

-- Calendar
drop policy "household reads events" on public.events;
create policy "household reads events" on public.events
  for select to authenticated
  using (private.can(household_id, 'calendar', 'view')
         or (private.can(household_id, 'calendar', 'own') and private.in_event(household_id, member_ids)));
drop policy "adults write events" on public.events;
create policy "calendar editors write events" on public.events
  for all to authenticated
  using (private.can(household_id, 'calendar', 'edit')) with check (private.can(household_id, 'calendar', 'edit'));

drop policy "owner or shared reads external events" on public.external_events;
create policy "owner or shared reads external events" on public.external_events
  for select to authenticated
  using (private.is_self(member_id) or exists (
    select 1 from public.calendar_connections c
    where c.id = connection_id and c.share_with_household and private.can(c.household_id, 'calendar', 'view')));

-- Schedules
drop policy "household reads activities" on public.activities;
create policy "household reads activities" on public.activities
  for select to authenticated
  using (private.can(household_id, 'schedules', 'view')
         or (private.can(household_id, 'schedules', 'own')
             and (private.is_self(member_id) or (helper_member_id is not null and private.is_self(helper_member_id)))));
drop policy "adults or self write activities" on public.activities;
create policy "schedule editors write activities" on public.activities
  for all to authenticated
  using (private.can(household_id, 'schedules', 'edit')) with check (private.can(household_id, 'schedules', 'edit'));

-- Routines
drop policy "household reads routines" on public.routines;
create policy "household reads routines" on public.routines
  for select to authenticated
  using (private.can(household_id, 'routines', 'view')
         or (private.can(household_id, 'routines', 'own') and private.is_self(member_id)));
drop policy "adults or self write routines" on public.routines;
create policy "routine editors write routines" on public.routines
  for all to authenticated
  using (private.can(household_id, 'routines', 'edit')) with check (private.can(household_id, 'routines', 'edit'));

drop policy "adults write routine items" on public.routine_items;
create policy "routine editors write routine items" on public.routine_items
  for all to authenticated
  using (private.can(household_id, 'routines', 'edit')) with check (private.can(household_id, 'routines', 'edit'));

drop policy "household reads and ticks routine checks" on public.routine_checks;
create policy "household reads routine checks" on public.routine_checks
  for select to authenticated using (private.sees_routine_item(routine_item_id));
create policy "helpers and editors tick routine items" on public.routine_checks
  for all to authenticated
  using (private.ticks_routine_item(routine_item_id))
  with check (private.ticks_routine_item(routine_item_id) and private.is_member(household_id));

-- Tasks: their policies ask these two functions.
create or replace function private.sees_tasks(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can(hid, 'tasks', 'view');
$$;
create or replace function private.edits_tasks(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.can(hid, 'tasks', 'edit');
$$;

-- Shopping
drop policy "household reads shopping lists" on public.shopping_lists;
create policy "household reads shopping lists" on public.shopping_lists
  for select to authenticated using (private.can(household_id, 'shopping', 'view'));
drop policy "adults manage shopping lists" on public.shopping_lists;
create policy "shopping editors manage lists" on public.shopping_lists
  for all to authenticated
  using (private.can(household_id, 'shopping', 'edit')) with check (private.can(household_id, 'shopping', 'edit'));
drop policy "household manages shopping items" on public.shopping_items;
create policy "household reads shopping items" on public.shopping_items
  for select to authenticated using (private.can(household_id, 'shopping', 'view'));
create policy "shopping editors manage items" on public.shopping_items
  for all to authenticated
  using (private.can(household_id, 'shopping', 'edit')) with check (private.can(household_id, 'shopping', 'edit'));

-- Work times on the timeline: times and colour only.
create or replace function public.household_busy_blocks(hid uuid, from_ts timestamptz, to_ts timestamptz)
returns table (member_id uuid, starts_at timestamptz, ends_at timestamptz, colour text)
language sql stable security definer set search_path = '' as $$
  select w.member_id, w.starts_at, w.ends_at, m.colour
    from public.work_entries w
    join public.members m on m.id = w.member_id
   where w.household_id = hid
     and (private.can(hid, 'work_times', 'view') or private.is_self(w.member_id))
     and w.starts_at < to_ts and w.ends_at > from_ts
   order by w.starts_at;
$$;

-- An unused invite is a way in, so its code is seen only by whoever made it
-- and the primary holder. Otherwise someone who may edit people could take
-- up an invite that gives more than they have.
drop policy "adults manage invites" on public.household_invites;
create policy "makers and the primary holder manage invites" on public.household_invites
  for all to authenticated
  using (private.is_primary(household_id) or (private.is_adult(household_id) and created_by = auth.uid()))
  with check (private.is_adult(household_id) and (private.is_primary(household_id) or created_by = auth.uid()));

-- Nothing uses these any more.
drop function private.sees_household(uuid);
drop function private.can_write(uuid, uuid);
drop function private.my_access(uuid);

-- ---------------------------------------------------------------------------
-- Guards: only the primary holder sets permissions
-- ---------------------------------------------------------------------------

create or replace function private.guard_member_update() returns trigger
language plpgsql set search_path = '' as $$
declare
  from_app boolean := current_user in ('authenticated', 'anon');
  primary_id uuid;
begin
  if new.household_id is distinct from old.household_id then
    raise exception 'A member cannot move to another household' using errcode = 'check_violation';
  end if;

  if from_app and new.user_id is distinct from old.user_id then
    raise exception 'Logins are linked with an invite code' using errcode = 'insufficient_privilege';
  end if;

  if new.kind is distinct from old.kind then
    if old.kind = 'adult' or new.kind = 'adult' then
      raise exception 'Adults join with their own login through an invite' using errcode = 'check_violation';
    end if;
    if from_app and not private.is_adult(old.household_id) then
      raise exception 'You can’t change who someone is' using errcode = 'insufficient_privilege';
    end if;
  end if;

  select h.primary_user_id into primary_id from public.households h where h.id = old.household_id;

  if from_app and (new.access, new.can_people, new.can_calendar, new.can_schedules, new.can_routines, new.can_tasks, new.can_shopping, new.can_work_times)
     is distinct from (old.access, old.can_people, old.can_calendar, old.can_schedules, old.can_routines, old.can_tasks, old.can_shopping, old.can_work_times) then
    if not private.is_primary(old.household_id) then
      raise exception 'Only the primary account holder can change access' using errcode = 'insufficient_privilege';
    end if;
    if old.user_id = primary_id then
      raise exception 'The primary account holder always has full access' using errcode = 'check_violation';
    end if;
  end if;

  if from_app and new.archived_at is distinct from old.archived_at then
    if not private.is_adult(old.household_id) then
      raise exception 'You can’t remove someone' using errcode = 'insufficient_privilege';
    end if;
    if old.user_id = primary_id then
      raise exception 'The primary account holder can’t be removed' using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

-- New members, and members whose starting point changes on its own, get
-- that starting point's levels. Runs after the guard (alphabetical order).
create function private.apply_access_preset() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.access is not distinct from old.access
       or (new.can_people, new.can_calendar, new.can_schedules, new.can_routines, new.can_tasks, new.can_shopping, new.can_work_times)
          is distinct from (old.can_people, old.can_calendar, old.can_schedules, old.can_routines, old.can_tasks, old.can_shopping, old.can_work_times) then
      return new;
    end if;
  end if;
  select p.people, p.calendar, p.schedules, p.routines, p.tasks, p.shopping, p.work_times
    into new.can_people, new.can_calendar, new.can_schedules, new.can_routines, new.can_tasks, new.can_shopping, new.can_work_times
    from private.access_presets p where p.access = new.access;
  return new;
end;
$$;

create trigger members_preset
  before insert or update on public.members
  for each row execute function private.apply_access_preset();

-- Whoever becomes the primary holder gets everything, by a handover or
-- because the previous holder deleted their account.
create function private.give_primary_everything() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.members m
     set access = 'full', can_people = p.people, can_calendar = p.calendar, can_schedules = p.schedules,
         can_routines = p.routines, can_tasks = p.tasks, can_shopping = p.shopping, can_work_times = p.work_times
    from private.access_presets p
   where p.access = 'full' and m.household_id = new.id and m.user_id = new.primary_user_id;
  return null;
end;
$$;

create trigger households_primary_everything
  after update of primary_user_id on public.households
  for each row when (new.primary_user_id is distinct from old.primary_user_id)
  execute function private.give_primary_everything();

-- An invite can't hand out more than the person sending it has.
create function private.may_give(hid uuid, given public.member_access) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_primary(hid) or exists (
    select 1 from private.access_presets p
     where p.access = given and p.access <> 'full'
       and private.can(hid, 'people', p.people) and private.can(hid, 'calendar', p.calendar)
       and private.can(hid, 'schedules', p.schedules) and private.can(hid, 'routines', p.routines)
       and private.can(hid, 'tasks', p.tasks)
       and private.can(hid, 'shopping', p.shopping) and private.can(hid, 'work_times', p.work_times));
$$;
grant execute on function private.may_give(uuid, public.member_access) to authenticated;

create or replace function private.guard_invite() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.email := nullif(lower(btrim(new.email)), '');
  if current_user in ('authenticated', 'anon') then
    if not private.is_adult(new.household_id) then
      raise exception 'You can’t invite people to this household' using errcode = 'insufficient_privilege';
    end if;
    if new.access = 'full' and not private.is_primary(new.household_id) then
      raise exception 'Only the primary account holder can invite someone with full access'
        using errcode = 'insufficient_privilege';
    end if;
    if not private.may_give(new.household_id, new.access) then
      raise exception 'You can’t invite someone with more access than you have' using errcode = 'insufficient_privilege';
    end if;
    if tg_op = 'INSERT' and not private.household_can_invite(new.household_id) then
      raise exception 'Inviting people to your household is part of the Family plan'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

-- Joining gives exactly what the invite says, also to someone who was
-- removed earlier with levels of their own.
create or replace function private.accept_invite(inv public.household_invites, display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  p private.access_presets;
begin
  select * into p from private.access_presets where access = inv.access;
  if inv.member_id is not null then
    update public.members
       set user_id = auth.uid(), access = inv.access, can_people = p.people, can_calendar = p.calendar,
           can_schedules = p.schedules, can_routines = p.routines, can_tasks = p.tasks, can_shopping = p.shopping, can_work_times = p.work_times
     where id = inv.member_id and household_id = inv.household_id and user_id is null;
  else
    -- Someone who was removed comes back as themselves.
    update public.members
       set archived_at = null, name = display_name, access = inv.access, can_people = p.people, can_calendar = p.calendar,
           can_schedules = p.schedules, can_routines = p.routines, can_tasks = p.tasks, can_shopping = p.shopping, can_work_times = p.work_times
     where household_id = inv.household_id and user_id = auth.uid() and archived_at is not null;
    if not found then
      insert into public.members (household_id, user_id, name, kind, access)
      values (inv.household_id, auth.uid(), display_name, inv.kind, inv.access);
    end if;
  end if;

  update public.household_invites
     set accepted_by = auth.uid(), accepted_at = now()
   where id = inv.id;
  return inv.household_id;
end;
$$;
