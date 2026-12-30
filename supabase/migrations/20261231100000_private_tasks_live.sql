-- A task that turns private leaves other people's open screens at once.
--
-- Live sync tells each person only about rows they may see, so nobody else
-- hears that a task has turned private, and it stayed on their screen until
-- they loaded the app again. Everyone in the household hears about `members`,
-- and a change there makes their app load its lists again. So touch the row of
-- the person who made it. It says nothing about the task.

create function private.announce_private_task() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.members set updated_at = now() where id = new.created_by;
  return null;
end;
$$;
revoke all on function private.announce_private_task() from public, anon, authenticated;

create trigger tasks_announce_private after update of is_private on public.tasks
  for each row when (new.is_private and not old.is_private)
  execute function private.announce_private_task();
