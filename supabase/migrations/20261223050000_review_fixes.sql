-- Fixes for three database bugs found in review (23 Dec 2026):
--   1. Someone removed from a household could not rejoin with a new invite,
--      because their removed row still held their login.
--   2. Reading a Family plan group failed: the two family policies checked
--      each other (infinite recursion), and the member check compared the
--      wrong column.
--   3. The Free limit of 3 dependents could be passed by adding a dependent
--      as removed, or removing one, adding another, then bringing the first
--      back. The limit now applies when a dependent is brought back too.

-- 1. Rejoining brings the removed row back instead of adding a second one.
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

  if inv.member_id is not null then
    update public.members set user_id = auth.uid()
     where id = inv.member_id and household_id = inv.household_id and user_id is null;
  else
    -- Someone who was removed comes back as themselves. Adults stay adults
    -- and teens stay teens, since nobody changes to or from adult by an edit.
    update public.members
       set archived_at = null, name = display_name
     where household_id = inv.household_id and user_id = auth.uid() and archived_at is not null;
    if not found then
      insert into public.members (household_id, user_id, name, kind)
      values (inv.household_id, auth.uid(), display_name, inv.kind);
    end if;
  end if;

  update public.household_invites
     set accepted_by = auth.uid(), accepted_at = now()
   where id = inv.id;
  return inv.household_id;
end;
$$;

-- 2. Family group policies use helpers that skip row-level security, so the
--    two tables no longer check each other.
create function private.owns_family_group(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.family_groups g where g.id = gid and g.owner_user_id = auth.uid());
$$;

create function private.in_family_group(gid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.family_group_members fm where fm.group_id = gid and fm.user_id = auth.uid());
$$;

grant execute on function private.owns_family_group(uuid) to authenticated;
grant execute on function private.in_family_group(uuid) to authenticated;

drop policy "owner and members read the family group" on public.family_groups;
create policy "owner and members read the family group" on public.family_groups
  for select to authenticated
  using (owner_user_id = auth.uid() or private.in_family_group(id));

drop policy "owner manages family group members" on public.family_group_members;
create policy "owner manages family group members" on public.family_group_members
  for all to authenticated
  using (user_id = auth.uid() or private.owns_family_group(group_id))
  with check (private.owns_family_group(group_id));

-- 3. The dependent limit applies when a dependent is added or brought back.
create or replace function private.enforce_dependent_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  best_limit int;
  unlimited boolean;
  current_count int;
begin
  -- Adults, rows added as removed, and edits that don't bring someone back don't count.
  if new.kind = 'adult' or new.archived_at is not null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.archived_at is null then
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
   where household_id = new.household_id and kind <> 'adult' and archived_at is null
     and id <> new.id;

  if current_count >= coalesce(best_limit, 3) then
    raise exception 'This plan allows up to % dependents', coalesce(best_limit, 3)
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger members_dependent_limit on public.members;
create trigger members_dependent_limit
  before insert or update of archived_at on public.members
  for each row execute function private.enforce_dependent_limit();
