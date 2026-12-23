-- Saving a routine or a job's pay rates replaces the old rows. Each now happens
-- in one transaction, so a save that fails part way leaves the old rows as they
-- were. Row-level security applies as before.

create function public.save_routine(hid uuid, rid uuid, mid uuid, routine_name text, days smallint[], steps jsonb)
returns uuid
language plpgsql set search_path = '' as $$
declare
  saved uuid;
begin
  if rid is null then
    insert into public.routines (household_id, member_id, name, days_of_week)
    values (hid, mid, routine_name, days)
    returning id into saved;
  else
    update public.routines set member_id = mid, name = routine_name, days_of_week = days
     where id = rid and household_id = hid
    returning id into saved;
    if saved is null then
      raise exception 'routine not found' using errcode = 'insufficient_privilege';
    end if;
    delete from public.routine_items where routine_id = saved;
  end if;

  insert into public.routine_items (household_id, routine_id, at_time, title, helper_member_id, sort_order)
  select hid, saved, (s.step ->> 'at_time')::time, s.step ->> 'title', (s.step ->> 'helper_member_id')::uuid, s.position - 1
    from jsonb_array_elements(steps) with ordinality as s (step, position);
  return saved;
end;
$$;
revoke all on function public.save_routine(uuid, uuid, uuid, text, smallint[], jsonb) from public, anon;
grant execute on function public.save_routine(uuid, uuid, uuid, text, smallint[], jsonb) to authenticated;

create function public.save_rate_rules(jid uuid, rules jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.rate_rules where job_id = jid;
  insert into public.rate_rules (job_id, kind, multiplier, fixed_rate, night_start, night_end, overtime_after_hours)
  select jid, (r ->> 'kind')::public.rate_rule_kind, (r ->> 'multiplier')::numeric, (r ->> 'fixed_rate')::numeric,
         (r ->> 'night_start')::time, (r ->> 'night_end')::time, (r ->> 'overtime_after_hours')::numeric
    from jsonb_array_elements(rules) as r;
end;
$$;
revoke all on function public.save_rate_rules(uuid, jsonb) from public, anon;
grant execute on function public.save_rate_rules(uuid, jsonb) to authenticated;
