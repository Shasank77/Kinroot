-- Removing someone in the app archives them, so they can rejoin later. Until
-- now only deleting them took their name off tasks and events, and what they
-- helped with said "Someone helps". Archiving now does the same. As before, a
-- task given only to that person goes with them.

create function private.forget_helper() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.activities set helper_member_id = null where helper_member_id = old.id;
  update public.routine_items set helper_member_id = null where helper_member_id = old.id;
  return null;
end;
$$;

create trigger members_forget_archived after update of archived_at on public.members
  for each row when (new.archived_at is not null and old.archived_at is null)
  execute function private.forget_removed_member();
create trigger members_forget_helper after update of archived_at on public.members
  for each row when (new.archived_at is not null and old.archived_at is null)
  execute function private.forget_helper();

-- Their own routines and activities are hidden while they're away, and come
-- back if they rejoin. Restrictive, so it applies on top of every other policy.
create function private.is_current_person(mid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.members m where m.id = mid and m.archived_at is null);
$$;
grant execute on function private.is_current_person(uuid) to authenticated;

create policy "removed people's routines are hidden" on public.routines
  as restrictive for select to authenticated using (private.is_current_person(member_id));
create policy "removed people's activities are hidden" on public.activities
  as restrictive for select to authenticated using (private.is_current_person(member_id));

-- Clear what people removed earlier left behind.
delete from public.tasks t
 where not exists (select 1 from unnest(t.member_ids) as ref join public.members m on m.id = ref and m.archived_at is null);
update public.tasks t
   set member_ids = array(select ref from unnest(t.member_ids) as ref join public.members m on m.id = ref and m.archived_at is null)
 where exists (select 1 from unnest(t.member_ids) as ref join public.members m on m.id = ref and m.archived_at is not null);
update public.events e
   set member_ids = array(select ref from unnest(e.member_ids) as ref join public.members m on m.id = ref and m.archived_at is null)
 where exists (select 1 from unnest(e.member_ids) as ref join public.members m on m.id = ref and m.archived_at is not null);
update public.activities a set helper_member_id = null
  from public.members m where m.id = a.helper_member_id and m.archived_at is not null;
update public.routine_items i set helper_member_id = null
  from public.members m where m.id = i.helper_member_id and m.archived_at is not null;
