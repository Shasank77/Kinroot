-- Events get a place, like activities, so it can be opened in maps.
alter table public.events
  add column place text check (char_length(place) between 1 and 200);

-- An emoji to show in someone's circle in place of their initial. The app offers a set to pick from.
-- Some, such as families, are several characters long.
alter table public.members
  add column emoji text check (char_length(emoji) between 1 and 16);

-- Someone who can't see everyone's details still sees the emoji of the people on their plans.
-- The columns a function returns can't be changed in place.
drop function public.people_on_my_plans(uuid);
create function public.people_on_my_plans(hid uuid)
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
     where t.household_id = hid and (private.can(hid, 'tasks', 'view') or me.id = any (t.member_ids))
  )
  select m.id, m.name, m.colour, m.emoji from public.members m
   where m.household_id = hid and m.archived_at is null and m.id in (select person from named);
$$;
revoke all on function public.people_on_my_plans(uuid) from public, anon;
grant execute on function public.people_on_my_plans(uuid) to authenticated;
