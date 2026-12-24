-- Only the person can bring themselves back to a household.
--
-- Anyone who manages people could bring back someone who had left or been
-- removed, without them knowing, even when they were in another household by
-- then. That showed the old household their work times again. They now come
-- back only by accepting an invite, which the app already asks for. People
-- without a sign-in, such as a young child, can still be brought back.
create function private.guard_member_return() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- Accepting an invite and leaving run as the database's owner, not as the app.
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;
  if old.user_id is not null and old.archived_at is not null and new.archived_at is null then
    raise exception 'They’re no longer in this household. Send them an invite to come back.' using errcode = 'insufficient_privilege';
  end if;
  if new.left_by_choice is distinct from old.left_by_choice then
    raise exception 'Whether someone left can’t be changed' using errcode = 'insufficient_privilege';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_member_return() from public, anon;
grant execute on function private.guard_member_return() to authenticated;

create trigger members_guard_return before update of archived_at, left_by_choice on public.members
  for each row execute function private.guard_member_return();
