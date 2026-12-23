-- Who sees and does what in a household is set by its primary account
-- holder, not worked out from ages. Kinroot stores no age for this.
--
--   * Each household has one primary account holder: the adult who made it,
--     until they hand the role to another adult.
--   * Each member with a sign-in has an access level the primary holder sets:
--       full   - see everything shared and manage the household
--                (dependents, events, routines, invites, removing people);
--       family - see everything shared; add and tick shopping, tick
--                routines, and edit their own details, routines and activities;
--       own    - see only their own details, routines, activities, the
--                events they are in, and the shopping list.
--     Nobody's jobs, pay or work log is shared at any level; family and
--     full see work times on the timeline, as before.
--   * Inviting people is part of the Family plan: Free, Plus and Pro are
--     for one person. The household's primary holder needs an active or
--     trial Family subscription, or the launch offer (everything free until
--     31 Jan 2027) must be on. People on any plan can be invited in.
--   * Invites carry the access level, and can be made out to an email
--     address. Someone who signs in with that address sees the invite and
--     joins with one tap; the code works as before. Kinroot sends no email
--     itself: the inviter shares the invite from their own phone.

create type public.member_access as enum ('full', 'family', 'own');

alter table public.households add column primary_user_id uuid;
update public.households set primary_user_id = created_by;
alter table public.households
  alter column primary_user_id set not null,
  alter column primary_user_id set default auth.uid();

alter table public.members add column access public.member_access not null default 'family';
update public.members set access = 'full' where kind = 'adult';

alter table public.household_invites
  add column access public.member_access not null default 'family',
  add column email text check (email is null or (email = lower(btrim(email)) and email like '%_@_%'));
create index household_invites_email_idx on public.household_invites (email) where accepted_at is null;

-- ---------------------------------------------------------------------------
-- Checks used by the policies (SECURITY DEFINER, so they skip row-level
-- security and policies don't check each other).
-- ---------------------------------------------------------------------------

create function private.my_access(hid uuid) returns public.member_access
language sql stable security definer set search_path = '' as $$
  select m.access from public.members m
   where m.household_id = hid and m.user_id = auth.uid() and m.archived_at is null
   limit 1;
$$;

-- "Manages the household": full access. Kept under its old name, so every
-- policy that let adults manage now follows the access level instead.
create or replace function private.is_adult(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_access(hid) = 'full', false);
$$;

create function private.sees_household(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_access(hid) in ('full', 'family'), false);
$$;

create function private.is_primary(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.households h where h.id = hid and h.primary_user_id = auth.uid())
     and private.is_member(hid);
$$;

create function private.in_event(hid uuid, ids uuid[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.members m
     where m.household_id = hid and m.id = any (ids) and m.user_id = auth.uid() and m.archived_at is null
  );
$$;

create function private.sees_routine(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.routines r
     where r.id = rid and (private.sees_household(r.household_id) or private.is_self(r.member_id))
  );
$$;

create function private.sees_routine_item(iid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.routine_items i
     where i.id = iid
       and (private.sees_routine(i.routine_id) or (i.helper_member_id is not null and private.is_self(i.helper_member_id)))
  );
$$;

grant execute on function private.my_access(uuid), private.sees_household(uuid), private.is_primary(uuid),
  private.in_event(uuid, uuid[]), private.sees_routine(uuid), private.sees_routine_item(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Reading follows the access level
-- ---------------------------------------------------------------------------

drop policy "members read their household's members" on public.members;
create policy "members read their household's members" on public.members
  for select to authenticated using (private.sees_household(household_id) or user_id = auth.uid());

drop policy "household reads routines" on public.routines;
create policy "household reads routines" on public.routines
  for select to authenticated using (private.sees_household(household_id) or private.is_self(member_id));

drop policy "household reads routine items" on public.routine_items;
create policy "household reads routine items" on public.routine_items
  for select to authenticated using (private.sees_routine_item(id));

drop policy "household reads routine checks" on public.routine_checks;
drop policy "household ticks routine items" on public.routine_checks;
create policy "household reads and ticks routine checks" on public.routine_checks
  for all to authenticated
  using (private.sees_routine_item(routine_item_id))
  with check (private.sees_routine_item(routine_item_id) and private.is_member(household_id));

drop policy "household reads activities" on public.activities;
create policy "household reads activities" on public.activities
  for select to authenticated
  using (private.sees_household(household_id) or private.is_self(member_id)
         or (helper_member_id is not null and private.is_self(helper_member_id)));

drop policy "household reads events" on public.events;
create policy "household reads events" on public.events
  for select to authenticated using (private.sees_household(household_id) or private.in_event(household_id, member_ids));

drop policy "owner or shared reads external events" on public.external_events;
create policy "owner or shared reads external events" on public.external_events
  for select to authenticated
  using (private.is_self(member_id) or exists (
    select 1 from public.calendar_connections c
    where c.id = connection_id and c.share_with_household and private.sees_household(c.household_id)));

-- Work times on the timeline: family and full see everyone's; own sees theirs.
create or replace function public.household_busy_blocks(hid uuid, from_ts timestamptz, to_ts timestamptz)
returns table (member_id uuid, starts_at timestamptz, ends_at timestamptz, colour text)
language sql stable security definer set search_path = '' as $$
  select w.member_id, w.starts_at, w.ends_at, m.colour
    from public.work_entries w
    join public.members m on m.id = w.member_id
   where w.household_id = hid
     and (private.sees_household(hid) or private.is_self(w.member_id))
     and w.starts_at < to_ts and w.ends_at > from_ts
   order by w.starts_at;
$$;

-- Only the primary holder deletes the whole household.
drop policy "adults delete their household" on public.households;
create policy "primary holder deletes the household" on public.households
  for delete to authenticated using (private.is_primary(id));

-- Nobody removes the primary holder's place.
drop policy "adults remove members" on public.members;
create policy "adults remove members" on public.members
  for delete to authenticated
  using (private.is_adult(household_id) and user_id is distinct from (
    select h.primary_user_id from public.households h where h.id = household_id));

-- ---------------------------------------------------------------------------
-- Guards: only the primary holder sets access; the role moves only through
-- transfer_primary() or account deletion.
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
      raise exception 'Only adults can change who someone is' using errcode = 'insufficient_privilege';
    end if;
  end if;

  select h.primary_user_id into primary_id from public.households h where h.id = old.household_id;

  if from_app and new.access is distinct from old.access then
    if not private.is_primary(old.household_id) then
      raise exception 'Only the primary account holder can change access' using errcode = 'insufficient_privilege';
    end if;
    if old.user_id = primary_id then
      raise exception 'The primary account holder always has full access' using errcode = 'check_violation';
    end if;
  end if;

  if from_app and new.archived_at is distinct from old.archived_at then
    if not private.is_adult(old.household_id) then
      raise exception 'Only adults can remove someone' using errcode = 'insufficient_privilege';
    end if;
    if old.user_id = primary_id then
      raise exception 'The primary account holder can’t be removed' using errcode = 'check_violation';
    end if;
  end if;

  return new;
end;
$$;

create function private.guard_household_update() returns trigger
language plpgsql set search_path = '' as $$
begin
  if current_user in ('authenticated', 'anon') and new.primary_user_id is distinct from old.primary_user_id then
    raise exception 'Use “Make primary” to hand over the household' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;

create trigger households_guard_update
  before update on public.households
  for each row execute function private.guard_household_update();

-- True when the household's primary holder is on the Family plan, or the
-- launch offer is on.
create function private.household_can_invite(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
           select 1 from public.app_settings a
            where a.free_access_until is not null and now() <= a.free_access_until)
      or exists (
           select 1 from public.households h
             join public.subscriptions s on s.user_id = h.primary_user_id
            where h.id = hid and s.plan = 'family' and s.status in ('trialing', 'active')
              and (s.current_period_ends_at is null or s.current_period_ends_at > now()));
$$;

-- For the app, so the invite screen can explain instead of failing.
create function public.can_invite(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_adult(hid) and private.household_can_invite(hid);
$$;

create function private.guard_invite() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.email := nullif(lower(btrim(new.email)), '');
  if current_user in ('authenticated', 'anon') then
    if new.access = 'full' and not private.is_primary(new.household_id) then
      raise exception 'Only the primary account holder can invite someone with full access'
        using errcode = 'insufficient_privilege';
    end if;
    if tg_op = 'INSERT' and not private.household_can_invite(new.household_id) then
      raise exception 'Inviting people to your household is part of the Family plan'
        using errcode = 'check_violation';
    end if;
  end if;
  return new;
end;
$$;

create trigger household_invites_guard
  before insert or update on public.household_invites
  for each row execute function private.guard_invite();

grant execute on function private.guard_household_update(), private.guard_invite(), private.household_can_invite(uuid) to authenticated;
revoke all on function public.can_invite(uuid) from public, anon;
grant execute on function public.can_invite(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Making and joining households
-- ---------------------------------------------------------------------------

create or replace function public.create_household(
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
  insert into public.households (name, time_zone, state, country, created_by, primary_user_id)
  values (household_name, tz, household_state, household_country, auth.uid(), auth.uid())
  returning id into hid;
  insert into public.members (household_id, user_id, name, kind, access)
  values (hid, auth.uid(), display_name, 'adult', 'full');
  insert into public.shopping_lists (household_id) values (hid);
  return hid;
end;
$$;

-- Shared by joining with a code and accepting an email invite.
create function private.accept_invite(inv public.household_invites, display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if inv.member_id is not null then
    update public.members set user_id = auth.uid(), access = inv.access
     where id = inv.member_id and household_id = inv.household_id and user_id is null;
  else
    -- Someone who was removed comes back as themselves.
    update public.members
       set archived_at = null, name = display_name, access = inv.access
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

create or replace function public.join_household(invite_code text, display_name text) returns uuid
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
  return private.accept_invite(inv, display_name);
end;
$$;

-- Invites made out to the signed-in person's email address.
create function public.my_invites()
returns table (id uuid, household_name text, invited_by text, kind public.member_kind,
               access public.member_access, expires_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select i.id, h.name,
         (select m.name from public.members m
           where m.household_id = i.household_id and m.user_id = i.created_by limit 1),
         i.kind, i.access, i.expires_at
    from public.household_invites i
    join public.households h on h.id = i.household_id
   where i.accepted_at is null and i.expires_at > now()
     and i.email = (select lower(u.email) from auth.users u where u.id = auth.uid())
   order by i.created_at;
$$;

create function public.accept_email_invite(invite_id uuid, display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.household_invites;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = 'insufficient_privilege';
  end if;
  select * into inv from public.household_invites i
   where i.id = invite_id and i.accepted_at is null and i.expires_at > now()
     and i.email = (select lower(u.email) from auth.users u where u.id = auth.uid())
   for update;
  if not found then
    raise exception 'This invite is not for this email address, or it has expired' using errcode = 'no_data_found';
  end if;
  return private.accept_invite(inv, display_name);
end;
$$;

-- The primary holder hands the role to another adult, who gets full access.
create function public.transfer_primary(new_primary_member uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  target public.members;
begin
  select * into target from public.members where id = new_primary_member;
  if not found or not private.is_primary(target.household_id) then
    raise exception 'Only the primary account holder can hand over the household' using errcode = 'insufficient_privilege';
  end if;
  if target.kind <> 'adult' or target.user_id is null or target.archived_at is not null then
    raise exception 'Choose an adult in the household with their own sign-in' using errcode = 'check_violation';
  end if;
  update public.members set access = 'full' where id = target.id;
  update public.households set primary_user_id = target.user_id where id = target.household_id;
end;
$$;

revoke all on function private.accept_invite(public.household_invites, text) from public;
revoke all on function public.my_invites(), public.accept_email_invite(uuid, text), public.transfer_primary(uuid) from public, anon;
grant execute on function public.my_invites(), public.accept_email_invite(uuid, text), public.transfer_primary(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Account deletion: the primary holder's role passes to another adult;
-- with no other adult, the household goes.
-- ---------------------------------------------------------------------------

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
   where me.user_id = auth.uid()
   order by h.created_at;
$$;

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  mine record;
  heir public.members;
begin
  if uid is null then
    raise exception 'Sign in to delete your account' using errcode = 'insufficient_privilege';
  end if;

  for mine in
    select m.id, m.household_id, h.primary_user_id = uid as is_primary
      from public.members m
      join public.households h on h.id = m.household_id
     where m.user_id = uid
  loop
    if mine.is_primary then
      -- Another adult takes over: one with full access first, then the
      -- longest-standing.
      select * into heir from public.members o
       where o.household_id = mine.household_id and o.kind = 'adult' and o.archived_at is null
         and o.user_id is not null and o.user_id <> uid
       order by (o.access = 'full') desc, o.created_at
       limit 1;
      if heir.id is null then
        delete from public.households where id = mine.household_id;
        continue;
      end if;
      update public.members set access = 'full' where id = heir.id;
      update public.households set primary_user_id = heir.user_id where id = mine.household_id;
    end if;

    delete from public.household_invites
     where household_id = mine.household_id and created_by = uid and accepted_at is null;
    update public.household_invites set accepted_by = null
     where household_id = mine.household_id and accepted_by = uid;
    update public.households
       set created_by = (select primary_user_id from public.households where id = mine.household_id)
     where id = mine.household_id and created_by = uid;
    delete from public.members where id = mine.id;
    heir := null;
  end loop;

  delete from public.subscriptions where user_id = uid;
  delete from public.family_groups where owner_user_id = uid;
  delete from public.family_group_members where user_id = uid;
  delete from private.promo_attempts where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;
