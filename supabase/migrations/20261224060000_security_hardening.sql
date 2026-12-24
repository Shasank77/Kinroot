-- Security review before release (24 Dec 2026). Each part closes a gap that
-- was reproduced on a test database; supabase/tests/rls_test.sql keeps it closed.
--
--   1. Invites: the app can no longer pick a code, a longer life or an old
--      invite to reuse, and unused invites stop working when their maker is
--      removed or their permissions change. Before, someone could make
--      themselves a way back in before being removed.
--   2. Joining: wrong codes are counted (10 a day), and an invite that can't
--      be used says so instead of claiming the person joined.
--   3. Removed people: they can't edit their old details, their work times
--      leave the timeline, and nobody else can destroy their private jobs
--      and pay by deleting their row.
--   4. The jobs limit also applies when an archived job is brought back.
--   5. Jobs, calendar links and shopping items stay in one household, and
--      signed-out visitors have no rights on any table.

-- ---------------------------------------------------------------------------
-- 1. Invites
-- ---------------------------------------------------------------------------

-- 8 characters from 32 that are hard to mix up (no 0, O, 1 or I): 256 times
-- as many codes as before. gen_random_uuid() is cryptographically random;
-- bytes 6 and 8 are skipped because a UUID fixes some of their bits.
create function private.new_invite_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + get_byte(u.bytes, n) % 32, 1), '')
    from (select uuid_send(gen_random_uuid()) as bytes) u,
         unnest(array[0, 1, 2, 3, 4, 5, 9, 10]) as n;
$$;
grant execute on function private.new_invite_code() to authenticated;
alter table public.household_invites alter column code set default private.new_invite_code();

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
    if not private.household_can_invite(new.household_id) then
      raise exception 'Inviting people to your household is part of the Family plan'
        using errcode = 'check_violation';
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

-- The app makes and deletes invites, and never edits one.
revoke update on public.household_invites from authenticated;

create function private.cancel_members_invites() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.user_id is not null then
    delete from public.household_invites
     where household_id = old.household_id and created_by = old.user_id and accepted_at is null;
  end if;
  return null;
end;
$$;

create trigger members_cancel_invites_on_change
  after update on public.members
  for each row
  when ((new.archived_at is not null and old.archived_at is null)
        or (new.access, new.can_people, new.can_calendar, new.can_schedules, new.can_routines, new.can_tasks, new.can_shopping, new.can_work_times)
           is distinct from
           (old.access, old.can_people, old.can_calendar, old.can_schedules, old.can_routines, old.can_tasks, old.can_shopping, old.can_work_times))
  execute function private.cancel_members_invites();

create trigger members_cancel_invites_on_delete
  after delete on public.members
  for each row execute function private.cancel_members_invites();

-- Only the primary holder gives full access, so the previous holder's unused
-- full invites end with a handover.
create function private.cancel_full_invites() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.household_invites
   where household_id = new.id and access = 'full' and accepted_at is null
     and created_by <> new.primary_user_id;
  return null;
end;
$$;

create trigger households_cancel_full_invites
  after update of primary_user_id on public.households
  for each row when (new.primary_user_id is distinct from old.primary_user_id)
  execute function private.cancel_full_invites();

-- Unused invites made before these rules.
delete from public.household_invites i
 where i.accepted_at is null
   and (i.expires_at > now() + interval '7 days'
        or not exists (select 1 from public.members m
                        where m.household_id = i.household_id and m.user_id = i.created_by and m.archived_at is null));

-- ---------------------------------------------------------------------------
-- 2. Joining
-- ---------------------------------------------------------------------------

create table private.invite_attempts (
  user_id uuid not null references auth.users (id) on delete cascade,
  tried_at timestamptz not null default now()
);
create index invite_attempts_user_idx on private.invite_attempts (user_id, tried_at);
alter table private.invite_attempts enable row level security;

create or replace function private.accept_invite(inv public.household_invites, display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  p private.access_presets;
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

-- Returns null when the code doesn't work. Raising would undo the count.
create or replace function public.join_household(invite_code text, display_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  inv public.household_invites;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = 'insufficient_privilege';
  end if;
  -- One try at a time per person, so many at once can't slip past the count.
  perform pg_advisory_xact_lock(hashtextextended('join_household:' || auth.uid()::text, 0));
  if (select count(*) from private.invite_attempts a
       where a.user_id = auth.uid() and a.tried_at > now() - interval '1 day') >= 10 then
    raise exception 'Too many wrong tries with an invite code today. Try again tomorrow.' using errcode = 'program_limit_exceeded';
  end if;

  select * into inv from public.household_invites
   where code = upper(trim(invite_code)) and accepted_at is null and expires_at > now()
   for update;
  if not found then
    delete from private.invite_attempts a where a.user_id = auth.uid() and a.tried_at < now() - interval '1 day';
    insert into private.invite_attempts (user_id) values (auth.uid());
    return null;
  end if;
  return private.accept_invite(inv, display_name);
end;
$$;

-- ---------------------------------------------------------------------------
-- 3. Removed people
-- ---------------------------------------------------------------------------

drop policy "adults or the member update a member" on public.members;
create policy "adults or the member update a member" on public.members
  for update to authenticated
  using (private.is_adult(household_id) or (user_id = auth.uid() and archived_at is null))
  with check (private.is_adult(household_id) or (user_id = auth.uid() and archived_at is null));

-- Deleting a member's row takes their jobs and pay with it, so for someone
-- with their own sign-in only they can do that, by deleting their account.
-- Others remove them by archiving, which is what the app does.
drop policy "adults remove members" on public.members;
create policy "adults delete members without a sign-in" on public.members
  for delete to authenticated using (private.is_adult(household_id) and user_id is null);

create or replace function public.household_busy_blocks(hid uuid, from_ts timestamptz, to_ts timestamptz)
returns table (member_id uuid, starts_at timestamptz, ends_at timestamptz, colour text)
language sql stable security definer set search_path = '' as $$
  select w.member_id, w.starts_at, w.ends_at, m.colour
    from public.work_entries w
    join public.members m on m.id = w.member_id
   where w.household_id = hid
     and m.archived_at is null
     and (private.can(hid, 'work_times', 'view') or private.is_self(w.member_id))
     and w.starts_at < to_ts and w.ends_at > from_ts
   order by w.starts_at;
$$;

-- ---------------------------------------------------------------------------
-- 4. The jobs limit
-- ---------------------------------------------------------------------------

create or replace function private.enforce_job_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  job_limit int;
  current_count int;
  owner uuid;
begin
  -- Archived jobs, and edits that don't bring one back, don't count.
  if new.archived_at is not null or (tg_op = 'UPDATE' and old.archived_at is null) then
    return new;
  end if;
  select user_id into owner from public.members where id = new.member_id;
  select max_jobs into job_limit from public.plan_limits where plan = private.effective_plan(owner);
  if job_limit is null then
    return new;
  end if;
  select count(*) into current_count from public.jobs
   where member_id = new.member_id and archived_at is null and id <> new.id;
  if current_count >= job_limit then
    raise exception 'This plan allows up to % jobs or clients', job_limit
      using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

drop trigger jobs_limit on public.jobs;
create trigger jobs_limit
  before insert or update of archived_at on public.jobs
  for each row execute function private.enforce_job_limit();

-- ---------------------------------------------------------------------------
-- 5. One household, and no rights for signed-out visitors
-- ---------------------------------------------------------------------------

create function private.check_member_household() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.members m where m.id = new.member_id and m.household_id = new.household_id) then
    raise exception 'That person is in a different household' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger jobs_member_household before insert or update of member_id, household_id on public.jobs
  for each row execute function private.check_member_household();
create trigger calendar_connections_member_household before insert or update of member_id, household_id on public.calendar_connections
  for each row execute function private.check_member_household();

create function private.check_shopping_list() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.shopping_lists l where l.id = new.list_id and l.household_id = new.household_id) then
    raise exception 'That shopping list is in a different household' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger shopping_items_same_household before insert or update of list_id, household_id on public.shopping_items
  for each row execute function private.check_shopping_list();

-- Row-level security already gives them nothing; this is a second lock.
revoke all on all tables in schema public from anon;
alter default privileges in schema public revoke all on tables from anon;

-- People mark their notifications read and briefs opened, and change nothing else in them.
revoke update on public.notifications, public.briefs from authenticated;
grant update (read_at) on public.notifications to authenticated;
grant update (opened_at) on public.briefs to authenticated;
