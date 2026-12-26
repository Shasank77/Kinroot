-- Households share for free.
--
-- Until now, inviting anyone needed the Family plan. Every plan can now share
-- a household:
--   * Free, Plus and Pro: up to 4 adults, counting whoever set it up. With the
--     Family plan, or while the launch offer is on, there is no limit.
--   * Free: up to 2 kids and teens, within its 3 dependents and pets. Plus and
--     Pro keep the dependent limits they had.
-- Limits only stop someone being added. A household that is already bigger,
-- for example when the launch offer ends, keeps everyone.

alter table public.plan_limits
  add column max_adults int,          -- null = unlimited
  add column max_kids_teens int;      -- null = only max_dependents counts
update public.plan_limits set max_adults = 4 where plan in ('free', 'plus', 'pro');
update public.plan_limits set max_kids_teens = 2 where plan = 'free';

-- Why one more person of this kind doesn't fit, or null when they do.
-- `except_id` leaves someone already in the household out of the count.
create function private.no_room_reason(hid uuid, new_kind public.member_kind, except_id uuid default null) returns text
language plpgsql stable security definer set search_path = '' as $$
declare
  adult_limit int;
  dependent_limit int;
  kid_limit int;
  unlimited boolean;
  current_count int;
begin
  if new_kind = 'adult' then
    -- True on the Family plan and during the launch offer.
    if private.household_can_invite(hid) then
      return null;
    end if;
    select l.max_adults into adult_limit
      from public.households h
      join public.plan_limits l on l.plan = private.effective_plan(h.primary_user_id)
     where h.id = hid;
    select count(*) into current_count from public.members
     where household_id = hid and kind = 'adult' and archived_at is null and id is distinct from except_id;
    if current_count >= adult_limit then
      return format('This household already has %s adults, the most without the Family plan', current_count);
    end if;
    return null;
  end if;

  -- Dependents go by the most generous plan among the household's adults.
  select bool_or(l.max_dependents is null), coalesce(max(l.max_dependents), 3),
         case when bool_or(l.max_kids_teens is null) then null else max(l.max_kids_teens) end
    into unlimited, dependent_limit, kid_limit
    from public.members m
    join public.plan_limits l on l.plan = private.effective_plan(m.user_id)
   where m.household_id = hid and m.kind = 'adult' and m.archived_at is null;
  if coalesce(unlimited, false) then
    return null;
  end if;

  select count(*) into current_count from public.members
   where household_id = hid and kind <> 'adult' and archived_at is null and id is distinct from except_id;
  if current_count >= dependent_limit then
    return format('This plan allows up to %s dependents', dependent_limit);
  end if;

  if new_kind in ('kid', 'teen') and kid_limit is not null then
    select count(*) into current_count from public.members
     where household_id = hid and kind in ('kid', 'teen') and archived_at is null and id is distinct from except_id;
    if current_count >= kid_limit then
      return format('This plan allows up to %s kids and teens', kid_limit);
    end if;
  end if;
  return null;
end;
$$;
revoke all on function private.no_room_reason(uuid, public.member_kind, uuid) from public, anon;
grant execute on function private.no_room_reason(uuid, public.member_kind, uuid) to authenticated;

create or replace function private.enforce_dependent_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  reason text;
begin
  -- Adults join through an invite, which checks their limit. Rows added as removed don't count.
  if new.kind = 'adult' or new.archived_at is not null then
    return new;
  end if;
  -- Nor do edits, unless they bring someone back or turn a pet or someone else into a kid or teen.
  if tg_op = 'UPDATE' and old.archived_at is null
     and (new.kind not in ('kid', 'teen') or old.kind in ('kid', 'teen')) then
    return new;
  end if;
  reason := private.no_room_reason(new.household_id, new.kind, new.id);
  if reason is not null then
    raise exception '%', reason using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger members_dependent_limit on public.members;
create trigger members_dependent_limit
  before insert or update of archived_at, kind on public.members
  for each row execute function private.enforce_dependent_limit();

create or replace function private.guard_invite() returns trigger
language plpgsql set search_path = '' as $$
declare
  reason text;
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
    -- A teen who is already in the household takes no more room when they get their own sign-in.
    if new.member_id is null then
      reason := private.no_room_reason(new.household_id, new.kind);
      if reason is not null then
        raise exception '%', reason using errcode = 'check_violation';
      end if;
    end if;
    -- The server decides these, whatever the app sends.
    new.code := private.new_invite_code();
    new.created_by := auth.uid();
    new.created_at := now();
    new.expires_at := now() + interval '7 days';
    new.accepted_by := null;
    new.accepted_at := null;
  end if;
  return new;
end;
$$;

-- As before, and the room is checked again when someone joins, because
-- several invites can be open at once.
create or replace function private.accept_invite(inv public.household_invites, display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  p private.access_presets;
  joining_as public.member_kind;
  reason text;
begin
  if exists (select 1 from public.members m
              where m.household_id = inv.household_id and m.user_id = auth.uid() and m.archived_at is null) then
    raise exception 'You are already in the household this invite code is for' using errcode = 'unique_violation';
  end if;

  select * into p from private.access_presets where access = inv.access;
  if inv.member_id is not null then
    update public.members
       set user_id = auth.uid(), access = inv.access, can_people = p.people, can_calendar = p.calendar,
           can_schedules = p.schedules, can_routines = p.routines, can_tasks = p.tasks, can_shopping = p.shopping, can_work_times = p.work_times
     where id = inv.member_id and household_id = inv.household_id and user_id is null and archived_at is null;
    if not found then
      raise exception 'This invite code is for someone who already signs in or has left. Ask for a new one.'
        using errcode = 'no_data_found';
    end if;
  else
    -- One at a time per household, so two people joining at once can't both take the last place.
    perform 1 from public.households where id = inv.household_id for update;
    -- Someone who was removed comes back as the kind they were.
    select m.kind into joining_as from public.members m
     where m.household_id = inv.household_id and m.user_id = auth.uid() and m.archived_at is not null;
    reason := private.no_room_reason(inv.household_id, coalesce(joining_as, inv.kind));
    if reason is not null then
      raise exception '%', reason using errcode = 'check_violation';
    end if;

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

-- For the invite screen, so it can explain instead of failing.
create function public.invite_room(hid uuid) returns table (adults boolean, teens boolean)
language sql stable security definer set search_path = '' as $$
  select private.no_room_reason(hid, 'adult') is null, private.no_room_reason(hid, 'teen') is null
   where private.is_adult(hid);
$$;
revoke all on function public.invite_room(uuid) from public, anon;
grant execute on function public.invite_room(uuid) to authenticated;

-- App versions from before this change ask this first. The limits now show when the invite is made.
create or replace function public.can_invite(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_adult(hid);
$$;
