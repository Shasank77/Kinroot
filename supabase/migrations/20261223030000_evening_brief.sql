-- An optional evening look at the next day. Empty means it is off.
alter table public.members add column evening_brief_time time;

comment on column public.members.evening_brief_time is
  'When to send the evening look at tomorrow, in the household time zone. Null means off.';
