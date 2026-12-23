-- Guards on editing members, so a row-level security "update" right cannot
-- be used to change who a member is:
--   * nobody moves a member to another household;
--   * logins are linked only through join_household();
--   * only adults change a member's kind or remove (archive) someone, and
--     nobody becomes or stops being an adult by an edit.

create function private.guard_member_update() returns trigger
language plpgsql set search_path = '' as $$
declare
  from_app boolean := current_user in ('authenticated', 'anon');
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

  if from_app and new.archived_at is distinct from old.archived_at
     and not private.is_adult(old.household_id) then
    raise exception 'Only adults can remove someone' using errcode = 'insufficient_privilege';
  end if;

  return new;
end;
$$;

create trigger members_guard_update
  before update on public.members
  for each row execute function private.guard_member_update();

grant execute on function private.guard_member_update() to authenticated;
