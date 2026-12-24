-- Afternoon shift loading: extra pay for the whole of a weekday shift that
-- finishes in the evening. No job gets one until its owner turns it on.

alter type public.rate_rule_kind add value if not exists 'afternoon';

-- For kind = afternoon: the shift finishes after the first time, and at or before the second.
alter table public.rate_rules
  add column shift_ends_after time,
  add column shift_ends_by time;

create or replace function public.save_rate_rules(jid uuid, rules jsonb) returns void
language plpgsql set search_path = '' as $$
begin
  delete from public.rate_rules where job_id = jid;
  insert into public.rate_rules (job_id, kind, multiplier, fixed_rate, night_start, night_end, overtime_after_hours, shift_ends_after, shift_ends_by)
  select jid, (r ->> 'kind')::public.rate_rule_kind, (r ->> 'multiplier')::numeric, (r ->> 'fixed_rate')::numeric,
         (r ->> 'night_start')::time, (r ->> 'night_end')::time, (r ->> 'overtime_after_hours')::numeric,
         (r ->> 'shift_ends_after')::time, (r ->> 'shift_ends_by')::time
    from jsonb_array_elements(rules) as r;
end;
$$;
