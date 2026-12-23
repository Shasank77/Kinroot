-- Family tasks: one-off jobs that one or more people in the household do.
--
--   * A task is shared by everyone it's assigned to: one tick finishes it.
--   * People who can edit tasks create, assign, change and delete them.
--     Anyone else can still keep tasks that are only for themselves.
--   * Whoever a task is assigned to always sees it and can tick it off,
--     whatever their access level.
--   * Being assigned a task makes a notification, and the server sends it to
--     that person's phones through Expo's push service (needs pg_net).

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 120),
  notes text check (char_length(notes) <= 1000),
  due_on date,
  due_time time check (due_time is null or due_on is not null),
  member_ids uuid[] not null check (cardinality(member_ids) between 1 and 50),
  created_by uuid references public.members (id) on delete set null,
  done_at timestamptz,
  done_by uuid references public.members (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index tasks_household_open_idx on public.tasks (household_id, due_on) where done_at is null;
create index notifications_unread_idx on public.notifications (member_id, created_at) where read_at is null;

create trigger tasks_updated_at before update on public.tasks
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Who sees and changes tasks. Only these two functions know about access
-- levels, so a change to how access works only touches them.
-- ---------------------------------------------------------------------------

create function private.sees_tasks(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.sees_household(hid);
$$;

create function private.edits_tasks(hid uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_access(hid) = 'full', false);
$$;

create function private.my_member_id(hid uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select m.id from public.members m
   where m.household_id = hid and m.user_id = auth.uid() and m.archived_at is null
   limit 1;
$$;

-- Tasks editors change any task; others only one that is just for themselves.
create function private.can_edit_task(hid uuid, made_by uuid, ids uuid[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.edits_tasks(hid)
      or coalesce(made_by = private.my_member_id(hid) and ids = array[private.my_member_id(hid)], false);
$$;

alter table public.tasks enable row level security;

create policy "household or assigned people read tasks" on public.tasks
  for select to authenticated
  using (private.sees_tasks(household_id) or private.edits_tasks(household_id) or private.in_event(household_id, member_ids));
create policy "editors add tasks, anyone adds their own" on public.tasks
  for insert to authenticated with check (private.can_edit_task(household_id, created_by, member_ids));
create policy "editors change tasks, assigned people tick them" on public.tasks
  for update to authenticated
  using (private.can_edit_task(household_id, created_by, member_ids) or private.in_event(household_id, member_ids))
  with check (private.can_edit_task(household_id, created_by, member_ids) or private.in_event(household_id, member_ids));
create policy "editors delete tasks, anyone deletes their own" on public.tasks
  for delete to authenticated using (private.can_edit_task(household_id, created_by, member_ids));

-- ---------------------------------------------------------------------------
-- Guard: who made and who ticked a task come from the sign-in, people
-- assigned are in the household, and assigned people can only tick.
-- ---------------------------------------------------------------------------

create function private.guard_task() returns trigger
language plpgsql set search_path = '' as $$
declare
  from_app boolean := current_user in ('authenticated', 'anon');
  added uuid[];
begin
  select coalesce(array_agg(distinct ref), '{}') into new.member_ids from unnest(new.member_ids) as ref;

  if tg_op = 'INSERT' then
    added := new.member_ids;
    if from_app then
      new.created_by := private.my_member_id(new.household_id);
    end if;
  else
    if new.household_id is distinct from old.household_id then
      raise exception 'A task cannot move to another household' using errcode = 'check_violation';
    end if;
    -- Someone assigned earlier may have left since; only new names are checked.
    select coalesce(array_agg(ref), '{}') into added
      from unnest(new.member_ids) as ref where ref <> all (old.member_ids);
    if from_app then
      new.created_by := old.created_by;
      if (new.title, new.notes, new.due_on, new.due_time) is distinct from (old.title, old.notes, old.due_on, old.due_time)
         or not (new.member_ids <@ old.member_ids and old.member_ids <@ new.member_ids) then
        if not (private.can_edit_task(old.household_id, old.created_by, old.member_ids)
                and private.can_edit_task(new.household_id, new.created_by, new.member_ids)) then
          raise exception 'You can tick this task off, but not change it' using errcode = 'insufficient_privilege';
        end if;
      end if;
    end if;
  end if;

  if not private.all_active_members(new.household_id, added) then
    raise exception 'Everyone named must be in the same household' using errcode = 'check_violation';
  end if;

  if new.done_at is null then
    new.done_by := null;
  elsif from_app then
    if tg_op = 'INSERT' or old.done_at is null then
      new.done_at := now();
      new.done_by := private.my_member_id(new.household_id);
    else
      new.done_at := old.done_at;
      new.done_by := old.done_by;
    end if;
  end if;
  return new;
end;
$$;

create function private.all_active_members(hid uuid, ids uuid[]) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from unnest(ids) as ref
     where not exists (
       select 1 from public.members m
        where m.id = ref and m.household_id = hid and m.archived_at is null));
$$;

create trigger tasks_guard before insert or update on public.tasks
  for each row execute function private.guard_task();

-- ---------------------------------------------------------------------------
-- Notifications: each newly assigned person with a sign-in gets one, except
-- the person doing the assigning.
-- ---------------------------------------------------------------------------

create function private.notify_task_people() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  added uuid[];
  assigner text;
begin
  if tg_op = 'DELETE' then
    delete from public.notifications
     where type = 'task_assigned' and read_at is null and household_id = old.household_id
       and data ->> 'taskId' = old.id::text;
    return null;
  end if;

  if tg_op = 'UPDATE' then
    -- Nobody needs a notice about a task they're off, or that is done.
    delete from public.notifications n
     where n.type = 'task_assigned' and n.read_at is null and n.household_id = new.household_id
       and n.data ->> 'taskId' = new.id::text
       and (new.done_at is not null or n.member_id <> all (new.member_ids));
    select coalesce(array_agg(ref), '{}') into added
      from unnest(new.member_ids) as ref where ref <> all (old.member_ids);
  else
    added := new.member_ids;
  end if;
  if new.done_at is not null or cardinality(added) = 0 then
    return null;
  end if;

  select m.name into assigner from public.members m
   where m.household_id = new.household_id and m.user_id = auth.uid();

  insert into public.notifications (household_id, member_id, type, title, body, data)
  select new.household_id, m.id, 'task_assigned',
         case when assigner is null then 'You have a new task' else assigner || ' gave you a task' end,
         new.title
           || case when new.due_on is null then '' else ', due ' || to_char(new.due_on, 'FMDy FMDD Mon') end
           || case when new.due_time is null then '' else ' at ' || to_char(new.due_time, 'FMHH12:MI am') end,
         jsonb_build_object('taskId', new.id, 'url', '/family')
    from public.members m
   where m.id = any (added) and m.household_id = new.household_id
     and m.user_id is not null and m.archived_at is null
     and m.user_id is distinct from auth.uid();
  return null;
end;
$$;

create trigger tasks_notify after insert or update or delete on public.tasks
  for each row execute function private.notify_task_people();

-- ---------------------------------------------------------------------------
-- Push: send each new notification to the person's phones.
-- ---------------------------------------------------------------------------

do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    create extension if not exists pg_net with schema extensions;
  end if;
end;
$$;

create function private.push_notification() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  messages jsonb;
begin
  select jsonb_agg(jsonb_build_object(
           'to', d.push_token, 'title', new.title, 'body', new.body,
           'data', new.data, 'sound', 'default', 'channelId', 'tasks'))
    into messages
    from public.devices d
   where d.member_id = new.member_id and d.platform in ('ios', 'android');
  if messages is not null and to_regnamespace('net') is not null then
    -- pg_net queues the request and sends it after the save, so this is quick.
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := messages);
  end if;
  return null;
exception when others then
  -- A push that can't be sent must not stop the task from saving.
  raise warning 'Push not sent: %', sqlerrm;
  return null;
end;
$$;

create trigger notifications_push after insert on public.notifications
  for each row execute function private.push_notification();

-- A phone belongs to whoever is signed in on it now, so registering moves it.
create function public.register_device(token text, device_platform text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  mid uuid;
begin
  select m.id into mid from public.members m
   where m.user_id = auth.uid() and m.archived_at is null
   order by m.created_at limit 1;
  if mid is null then
    raise exception 'Join a household first' using errcode = 'insufficient_privilege';
  end if;
  if token !~ '^Expo(nent)?PushToken\[[^\]]+\]$' then
    raise exception 'That is not a push token' using errcode = 'check_violation';
  end if;
  insert into public.devices (member_id, push_token, platform)
  values (mid, token, device_platform)
  on conflict (push_token) do update set member_id = excluded.member_id, platform = excluded.platform;
end;
$$;

revoke all on function public.register_device(text, text) from public, anon;
grant execute on function public.register_device(text, text) to authenticated;
grant execute on function private.sees_tasks(uuid), private.edits_tasks(uuid), private.my_member_id(uuid),
  private.can_edit_task(uuid, uuid, uuid[]), private.all_active_members(uuid, uuid[]), private.guard_task() to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.tasks;
  end if;
end;
$$;
