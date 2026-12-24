-- What people with "Own only" access see, and saving over someone's change.

-- An event with nobody picked, such as a family dinner, is for the whole
-- household. People who see only their own events missed those.
drop policy "household reads events" on public.events;
create policy "household reads events" on public.events
  for select to authenticated
  using (private.can(household_id, 'calendar', 'view')
         or (private.can(household_id, 'calendar', 'own')
             and (cardinality(member_ids) = 0 or private.in_event(household_id, member_ids))));

-- They help with steps of someone's routine, but couldn't see the routine
-- the steps are in, so the steps never showed. They still see only the steps
-- they help with.
create function private.helps_routine(rid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.routine_items i
                  where i.routine_id = rid and i.helper_member_id is not null and private.is_self(i.helper_member_id));
$$;
grant execute on function private.helps_routine(uuid) to authenticated;
drop policy "household reads routines" on public.routines;
create policy "household reads routines" on public.routines
  for select to authenticated
  using (private.can(household_id, 'routines', 'view')
         or (private.can(household_id, 'routines', 'own') and (private.is_self(member_id) or private.helps_routine(id))));

-- Names and colours of the people on the plans someone can see, for those who
-- can't see everyone's details. Without it their app says "Someone: Swimming".
create function public.people_on_my_plans(hid uuid)
returns table (id uuid, name text, colour text)
language sql stable security definer set search_path = '' as $$
  with me as (
    select m.id from public.members m
     where m.household_id = hid and m.user_id = auth.uid() and m.archived_at is null
  ), named as (
    select unnest(array[a.member_id, a.helper_member_id]) as person
      from public.activities a, me
     where a.household_id = hid and private.can(hid, 'schedules', 'own')
       and (private.can(hid, 'schedules', 'view') or me.id in (a.member_id, a.helper_member_id))
    union
    select unnest(array[r.member_id, i.helper_member_id])
      from public.routines r join public.routine_items i on i.routine_id = r.id, me
     where r.household_id = hid and private.can(hid, 'routines', 'own')
       and (private.can(hid, 'routines', 'view') or me.id in (r.member_id, i.helper_member_id))
    union
    select unnest(e.member_ids) from public.events e, me
     where e.household_id = hid and private.can(hid, 'calendar', 'own')
       and (private.can(hid, 'calendar', 'view') or me.id = any (e.member_ids))
    union
    select unnest(t.member_ids) from public.tasks t, me
     where t.household_id = hid and (private.can(hid, 'tasks', 'view') or me.id = any (t.member_ids))
  )
  select m.id, m.name, m.colour from public.members m
   where m.household_id = hid and m.archived_at is null and m.id in (select person from named);
$$;
revoke all on function public.people_on_my_plans(uuid) from public, anon;
grant execute on function public.people_on_my_plans(uuid) to authenticated;

-- Saving a routine keeps the steps that are still in it, and so their ticks.
-- `seen` is when the routine was last changed as far as the person saving
-- knows. If someone else saved since, nothing is saved and the answer is null.
drop function public.save_routine(uuid, uuid, uuid, text, smallint[], jsonb);
create function public.save_routine(hid uuid, rid uuid, mid uuid, routine_name text, days smallint[], steps jsonb,
                                    seen timestamptz default null)
returns uuid
language plpgsql set search_path = '' as $$
declare
  saved uuid;
  changed timestamptz;
begin
  if rid is null then
    insert into public.routines (household_id, member_id, name, days_of_week)
    values (hid, mid, routine_name, days)
    returning id into saved;
  else
    select r.updated_at into changed from public.routines r where r.id = rid and r.household_id = hid for update;
    if seen is not null and changed is distinct from seen and changed is not null then
      return null;
    end if;
    update public.routines set member_id = mid, name = routine_name, days_of_week = days
     where id = rid and household_id = hid
    returning id into saved;
    if saved is null then
      raise exception 'routine not found' using errcode = 'insufficient_privilege';
    end if;
    delete from public.routine_items i
     where i.routine_id = saved
       and not exists (select 1 from jsonb_array_elements(steps) s where (s ->> 'id')::uuid = i.id);
    update public.routine_items i
       set at_time = (s.step ->> 'at_time')::time, title = s.step ->> 'title',
           helper_member_id = (s.step ->> 'helper_member_id')::uuid, sort_order = s.position - 1
      from jsonb_array_elements(steps) with ordinality as s (step, position)
     where i.routine_id = saved and i.id = (s.step ->> 'id')::uuid;
  end if;

  insert into public.routine_items (household_id, routine_id, at_time, title, helper_member_id, sort_order)
  select hid, saved, (s.step ->> 'at_time')::time, s.step ->> 'title', (s.step ->> 'helper_member_id')::uuid, s.position - 1
    from jsonb_array_elements(steps) with ordinality as s (step, position)
   where not exists (select 1 from public.routine_items i where i.routine_id = saved and i.id = (s.step ->> 'id')::uuid);
  return saved;
end;
$$;
revoke all on function public.save_routine(uuid, uuid, uuid, text, smallint[], jsonb, timestamptz) from public, anon;
grant execute on function public.save_routine(uuid, uuid, uuid, text, smallint[], jsonb, timestamptz) to authenticated;
