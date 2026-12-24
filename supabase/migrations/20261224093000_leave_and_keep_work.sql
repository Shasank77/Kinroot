-- Leaving a household, and jobs that stay with their owner.
--
-- Someone who started their own household by mistake could only join their
-- family's by deleting their account. Now an adult can leave, and join or
-- start another.
--
-- Jobs, pay, work logs and My Health belong to a person, not to a household.
-- They used to stay behind with someone who was removed, and went for good if
-- that household was later deleted. Now they come along to the next household
-- the person joins or starts, and wait for them if their household is deleted.

alter table public.members add column left_by_choice boolean not null default false;

-- Moves a person's own things from one of their places to another.
create function private.move_own_things(from_member uuid, to_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  hid uuid;
begin
  select m.household_id into hid from public.members m where m.id = to_member;
  -- Jobs first: a work entry has to match its job.
  update public.jobs set member_id = to_member, household_id = hid where member_id = from_member;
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

-- Joining, coming back or starting a household brings the person's own things along.
create function private.bring_own_things() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_place uuid;
begin
  for old_place in
    select m.id from public.members m
     where m.user_id = new.user_id and m.id <> new.id and m.archived_at is not null
     order by m.archived_at desc
  loop
    perform private.move_own_things(old_place, new.id);
  end loop;
  -- The empty places kept below, for someone whose household was deleted.
  delete from public.households h
   where h.primary_user_id = new.user_id
     and exists (select 1 from public.members m
                  where m.household_id = h.id and m.user_id = new.user_id and m.archived_at is not null)
     and not exists (select 1 from public.members m
                      where m.household_id = h.id and m.user_id is distinct from new.user_id);
  return null;
end;
$$;

create trigger members_bring_own_things_on_insert after insert on public.members
  for each row when (new.user_id is not null and new.archived_at is null)
  execute function private.bring_own_things();
create trigger members_bring_own_things_on_return after update of user_id, archived_at on public.members
  for each row when (new.user_id is not null and new.archived_at is null
                     and (old.user_id is distinct from new.user_id or old.archived_at is not null))
  execute function private.bring_own_things();

-- Deleting a household deletes everything in it. People with a sign-in who
-- logged work or health there first get an empty place of their own to hold
-- it. They count as having left it, so the app still asks them to join or
-- start a household.
create function private.keep_own_things() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  person public.members;
  hid uuid;
  mid uuid;
begin
  for person in
    select m.* from public.members m
     where m.household_id = old.id and m.user_id is not null
       and (exists (select 1 from public.jobs j where j.member_id = m.id)
            or exists (select 1 from public.health_settings s where s.member_id = m.id))
  loop
    select m.id into mid from public.members m
     where m.user_id = person.user_id and m.household_id <> old.id and m.archived_at is null
     limit 1;
    if mid is not null then
      perform private.move_own_things(person.id, mid);
      continue;
    end if;
    insert into public.households (name, time_zone, state, country, created_by, primary_user_id)
    values (old.name, old.time_zone, old.state, old.country, person.user_id, person.user_id)
    returning id into hid;
    insert into public.members (household_id, user_id, name, kind, colour, access, archived_at, left_by_choice)
    values (hid, person.user_id, person.name, person.kind, person.colour, 'full',
            coalesce(person.archived_at, now()), person.left_by_choice)
    returning id into mid;
    perform private.move_own_things(person.id, mid);
  end loop;
  return old;
end;
$$;

create trigger households_keep_own_things before delete on public.households
  for each row execute function private.keep_own_things();

-- The primary account holder's role passes to another adult: one with full
-- access first, then the longest-standing. False when there is nobody.
create function private.hand_over_household(hid uuid, leaving uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  heir public.members;
begin
  select * into heir from public.members o
   where o.household_id = hid and o.kind = 'adult' and o.archived_at is null
     and o.user_id is not null and o.user_id <> leaving
   order by (o.access = 'full') desc, o.created_at
   limit 1;
  if heir.id is null then
    return false;
  end if;
  update public.members set access = 'full' where id = heir.id;
  update public.households set primary_user_id = heir.user_id where id = hid;
  return true;
end;
$$;

-- An adult leaves their household. With no other adult to take over, the
-- household is deleted, as when they delete their account.
create function public.leave_household(hid uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  me public.members;
  place public.households;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = 'insufficient_privilege';
  end if;
  -- Locked, so nobody can join while it is being deleted.
  select * into place from public.households h where h.id = hid for update;
  select * into me from public.members m
   where m.household_id = hid and m.user_id = auth.uid() and m.archived_at is null;
  if me.id is null then
    raise exception 'You are not in this household' using errcode = 'insufficient_privilege';
  end if;
  if me.kind <> 'adult' then
    raise exception 'Ask an adult in the household to remove you' using errcode = 'insufficient_privilege';
  end if;

  update public.members set left_by_choice = true where id = me.id;
  if place.primary_user_id = auth.uid() and not private.hand_over_household(hid, auth.uid()) then
    delete from public.households where id = hid;
    return;
  end if;
  -- As for someone who is removed: their name comes off plans, and their unused invites end.
  update public.members set archived_at = now() where id = me.id;
end;
$$;

-- Someone who comes back has not left.
create function private.clear_left_by_choice() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.left_by_choice := false;
  return new;
end;
$$;
create trigger members_clear_left before update of archived_at on public.members
  for each row when (new.archived_at is null and old.archived_at is not null)
  execute function private.clear_left_by_choice();

-- As before, except that the person's own things go first, so nothing is
-- kept for someone who is deleting them.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  mine record;
begin
  if uid is null then
    raise exception 'Sign in to delete your account' using errcode = 'insufficient_privilege';
  end if;

  delete from public.jobs j using public.members m where m.id = j.member_id and m.user_id = uid;
  delete from public.health_settings s using public.members m where m.id = s.member_id and m.user_id = uid;

  for mine in
    select m.id, m.household_id, h.primary_user_id = uid as is_primary
      from public.members m
      join public.households h on h.id = m.household_id
     where m.user_id = uid
  loop
    if mine.is_primary and not private.hand_over_household(mine.household_id, uid) then
      delete from public.households where id = mine.household_id;
      continue;
    end if;

    delete from public.household_invites
     where household_id = mine.household_id and created_by = uid and accepted_at is null;
    update public.household_invites set accepted_by = null
     where household_id = mine.household_id and accepted_by = uid;
    update public.households
       set created_by = (select primary_user_id from public.households where id = mine.household_id)
     where id = mine.household_id and created_by = uid;
    delete from public.members where id = mine.id;
  end loop;

  delete from public.subscriptions where user_id = uid;
  delete from public.family_groups where owner_user_id = uid;
  delete from public.family_group_members where user_id = uid;
  delete from private.promo_attempts where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;

-- The message before deleting an account or leaving is about the household
-- the person is in, not ones they left or the empty places kept above.
create or replace function public.account_deletion_preview()
returns table (
  household_id uuid,
  household_name text,
  deletes_household boolean,
  other_adults integer,
  teens_with_login integer,
  dependents integer
)
language sql stable security definer set search_path = '' as $$
  select h.id,
         h.name,
         h.primary_user_id = auth.uid() and not exists (
           select 1 from public.members o
            where o.household_id = h.id and o.kind = 'adult' and o.archived_at is null
              and o.user_id is not null and o.user_id <> auth.uid()),
         (select count(*)::integer from public.members o
           where o.household_id = h.id and o.kind = 'adult' and o.archived_at is null
             and o.user_id is distinct from auth.uid()),
         (select count(*)::integer from public.members o
           where o.household_id = h.id and o.kind = 'teen' and o.user_id is not null
             and o.archived_at is null and o.user_id is distinct from auth.uid()),
         (select count(*)::integer from public.members o
           where o.household_id = h.id and o.user_id is null and o.archived_at is null)
    from public.members me
    join public.households h on h.id = me.household_id
   where me.user_id = auth.uid() and me.archived_at is null
   order by h.created_at;
$$;

revoke all on function private.move_own_things(uuid, uuid), private.bring_own_things(), private.keep_own_things(),
  private.hand_over_household(uuid, uuid) from public, anon, authenticated;
revoke all on function public.leave_household(uuid) from public, anon;
grant execute on function public.leave_household(uuid) to authenticated;

-- People already in a new household get what they left in an earlier one.
do $$
declare
  pair record;
begin
  for pair in
    select o.id as old_place, n.id as new_place
      from public.members o
      join public.members n on n.user_id = o.user_id and n.id <> o.id and n.archived_at is null
     where o.archived_at is not null
     order by o.archived_at desc
  loop
    perform private.move_own_things(pair.old_place, pair.new_place);
  end loop;
end $$;
