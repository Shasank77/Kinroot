-- When someone leaves a household (they delete their account, or the primary
-- account holder removes them), take their name off family tasks and events.
-- Who made or ticked a task is already cleared by the foreign keys. A task
-- given only to that person goes with them, because nobody else is on it.

create function private.forget_removed_member() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.tasks
   where household_id = old.household_id and member_ids = array[old.id];
  update public.tasks
     set member_ids = array_remove(member_ids, old.id)
   where household_id = old.household_id and old.id = any (member_ids);
  update public.events
     set member_ids = array_remove(member_ids, old.id)
   where household_id = old.household_id and old.id = any (member_ids);
  return null;
end;
$$;

create trigger members_forget_removed after delete on public.members
  for each row execute function private.forget_removed_member();

-- Clear names already left behind by people who are gone.
delete from public.tasks t
 where not exists (select 1 from unnest(t.member_ids) as ref join public.members m on m.id = ref);
update public.tasks t
   set member_ids = array(select ref from unnest(t.member_ids) as ref where exists (select 1 from public.members m where m.id = ref))
 where exists (select 1 from unnest(t.member_ids) as ref where not exists (select 1 from public.members m where m.id = ref));
update public.events e
   set member_ids = array(select ref from unnest(e.member_ids) as ref where exists (select 1 from public.members m where m.id = ref))
 where exists (select 1 from unnest(e.member_ids) as ref where not exists (select 1 from public.members m where m.id = ref));
