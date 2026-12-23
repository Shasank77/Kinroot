-- Keeps references inside one household: an activity, routine or step can
-- only name members of its own household, a step belongs to a routine in
-- the same household, and a tick to a step in the same household.

create function private.check_same_household() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  ids uuid[];
  bad boolean;
begin
  if tg_table_name = 'activities' then
    ids := array[new.member_id, new.helper_member_id];
  elsif tg_table_name = 'routines' then
    ids := array[new.member_id];
  elsif tg_table_name = 'routine_items' then
    ids := array[new.helper_member_id];
    if not exists (select 1 from public.routines r where r.id = new.routine_id and r.household_id = new.household_id) then
      raise exception 'Step and routine are in different households' using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'routine_checks' then
    ids := array[new.done_by];
    if not exists (select 1 from public.routine_items i where i.id = new.routine_item_id and i.household_id = new.household_id) then
      raise exception 'Tick and step are in different households' using errcode = 'check_violation';
    end if;
  elsif tg_table_name = 'events' then
    ids := new.member_ids;
  end if;

  select exists (
    select 1 from unnest(ids) as named(member_ref)
    where named.member_ref is not null
      and not exists (
        select 1 from public.members m where m.id = named.member_ref and m.household_id = new.household_id
      )
  ) into bad;
  if bad then
    raise exception 'Everyone named must be in the same household' using errcode = 'check_violation';
  end if;
  return new;
end;
$$;

create trigger activities_same_household before insert or update on public.activities
  for each row execute function private.check_same_household();
create trigger routines_same_household before insert or update on public.routines
  for each row execute function private.check_same_household();
create trigger routine_items_same_household before insert or update on public.routine_items
  for each row execute function private.check_same_household();
create trigger routine_checks_same_household before insert or update on public.routine_checks
  for each row execute function private.check_same_household();
create trigger events_same_household before insert or update on public.events
  for each row execute function private.check_same_household();

grant execute on function private.check_same_household() to authenticated;
