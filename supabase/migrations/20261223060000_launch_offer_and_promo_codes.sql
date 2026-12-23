-- Launch offer and test promo codes.
--
-- 1. Everyone gets every feature (Pro) free until free_access_until, set to
--    the end of 31 Jan 2027 in Sydney. To move it, change the row:
--      update public.app_settings set free_access_until = '...' where id = true;
--    The app shows the same date from src/domain/plans.ts.
-- 2. Promo codes for early testers: each gives 3 months of Pro, starting
--    when the free period ends, or when it's redeemed if that's later.
--    One use per code and one code per person. Codes are stored only as
--    SHA-256 hashes, so the list itself never sits in the database; load
--    them with scripts/promo-codes.mjs (see docs/setup.md).
-- 3. A person's plan is now the best of: the launch offer, their own
--    subscription, a promo code, and a Family plan they belong to.

create table public.app_settings (
  id boolean primary key default true check (id),
  free_access_until timestamptz
);
insert into public.app_settings (id, free_access_until) values (true, '2027-01-31 23:59:59+11');
alter table public.app_settings enable row level security;
create policy "anyone signed in reads app settings" on public.app_settings
  for select to authenticated using (true);

create table private.promo_codes (
  code_hash text primary key,          -- sha256 of the code in capitals without dashes or spaces
  plan public.plan_id not null default 'pro',
  months int not null default 3 check (months between 1 and 24),
  valid_until timestamptz not null,    -- last moment the code can be redeemed
  batch text,                          -- e.g. 'early testers'
  redeemed_by uuid unique,             -- one code per person
  redeemed_at timestamptz,
  plan_starts_at timestamptz,
  plan_ends_at timestamptz,
  created_at timestamptz not null default now()
);
alter table private.promo_codes enable row level security;

create table private.promo_attempts (
  user_id uuid not null,
  tried_at timestamptz not null default now()
);
create index promo_attempts_user_idx on private.promo_attempts (user_id, tried_at);
alter table private.promo_attempts enable row level security;

create or replace function private.effective_plan(uid uuid) returns public.plan_id
language sql stable security definer set search_path = '' as $$
  select coalesce(max(p), 'free'::public.plan_id) from (
    -- Launch offer: everything free for everyone until the set date.
    select 'pro'::public.plan_id as p
      from public.app_settings a
     where a.free_access_until is not null and now() <= a.free_access_until
    union all
    select case when s.plan = 'family' then 'pro'::public.plan_id else s.plan end
      from public.subscriptions s
     where s.user_id = uid and s.status in ('trialing', 'active')
    union all
    select case when c.plan = 'family' then 'pro'::public.plan_id else c.plan end
      from private.promo_codes c
     where c.redeemed_by = uid and now() >= c.plan_starts_at and now() < c.plan_ends_at
    union all
    select 'pro'::public.plan_id
      from public.family_group_members fm
      join public.family_groups g on g.id = fm.group_id
      join public.subscriptions s on s.user_id = g.owner_user_id
     where fm.user_id = uid and fm.accepted_at is not null
       and s.plan = 'family' and s.status in ('trialing', 'active')
  ) plans;
$$;

-- What the app shows on the Me tab.
create function public.my_plan()
returns table (plan public.plan_id, free_access_until timestamptz, promo_plan public.plan_id, promo_starts_at timestamptz, promo_ends_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select private.effective_plan(auth.uid()),
         (select a.free_access_until from public.app_settings a),
         c.plan, c.plan_starts_at, c.plan_ends_at
    from (select 1) one
    left join private.promo_codes c on c.redeemed_by = auth.uid();
$$;

-- Returns one row on success and no rows when the code doesn't work.
create function public.redeem_promo_code(code text)
returns table (plan public.plan_id, plan_starts_at timestamptz, plan_ends_at timestamptz)
language plpgsql security definer set search_path = '' as $$
declare
  hashed text := encode(sha256(convert_to(upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex');
  found_code private.promo_codes;
  starts timestamptz;
begin
  if auth.uid() is null then
    raise exception 'Sign in first' using errcode = 'insufficient_privilege';
  end if;
  if (select count(*) from private.promo_attempts a
       where a.user_id = auth.uid() and a.tried_at > now() - interval '1 day') >= 10 then
    raise exception 'Too many tries today. Try again tomorrow.' using errcode = 'check_violation';
  end if;
  if exists (select 1 from private.promo_codes c where c.redeemed_by = auth.uid()) then
    raise exception 'You have already used a promo code' using errcode = 'check_violation';
  end if;

  select * into found_code from private.promo_codes c where c.code_hash = hashed for update;
  if not found or found_code.redeemed_by is not null or found_code.valid_until < now() then
    -- Count the miss and return no row, rather than raising, so the count is kept.
    insert into private.promo_attempts (user_id) values (auth.uid());
    return;
  end if;

  starts := greatest(now(), coalesce((select a.free_access_until from public.app_settings a), now()));
  update private.promo_codes c
     set redeemed_by = auth.uid(), redeemed_at = now(),
         plan_starts_at = starts, plan_ends_at = starts + make_interval(months => found_code.months)
   where c.code_hash = hashed
  returning c.plan, c.plan_starts_at, c.plan_ends_at into plan, plan_starts_at, plan_ends_at;
  return next;
end;
$$;

revoke execute on function public.my_plan() from public, anon;
revoke execute on function public.redeem_promo_code(text) from public, anon;
grant execute on function public.my_plan() to authenticated;
grant execute on function public.redeem_promo_code(text) to authenticated;
grant execute on function private.effective_plan(uuid) to authenticated;
