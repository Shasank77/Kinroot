-- Private tasks: someone's own task that nobody else in the household sees,
-- whatever their access, the primary account holder included.
--
--   * A private task is for one person, the one who made it.
--   * The policy is restrictive, so it applies on top of the others and Full
--     access doesn't open it.

alter table public.tasks
  add column is_private boolean not null default false,
  add constraint tasks_private_is_for_one check (not is_private or cardinality(member_ids) = 1);

create policy "private tasks are only for their person" on public.tasks
  as restrictive for all to authenticated
  using (not is_private or member_ids = array[private.my_member_id(household_id)])
  with check (
    not is_private
    or (member_ids = array[private.my_member_id(household_id)] and created_by = private.my_member_id(household_id))
  );

-- The names on the plans someone sees leave out other people's private tasks.
create or replace function public.people_on_my_plans(hid uuid)
returns table (id uuid, name text, colour text, emoji text)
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
     where t.household_id = hid and (me.id = any (t.member_ids) or (not t.is_private and private.can(hid, 'tasks', 'view')))
  )
  select m.id, m.name, m.colour, m.emoji from public.members m
   where m.household_id = hid and m.archived_at is null and m.id in (select person from named);
$$;
revoke all on function public.people_on_my_plans(uuid) from public, anon;
grant execute on function public.people_on_my_plans(uuid) to authenticated;
