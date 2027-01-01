-- Promo codes for the early testers give Pro until 30 April 2027, the same
-- day for everyone, instead of 3 months from when each code is used.
-- Shasank decided this on 1 January 2027.
--
-- A code can now carry a fixed end (ends_at). Codes without one still give
-- `months` from when their Pro starts.

-- "if not exists" because a first attempt on 1 Jan may have run part of this.
alter table private.promo_codes add column if not exists ends_at timestamptz;

-- The 100 early tester codes: Pro ends at the end of 30 April 2027, Sydney
-- time, and a code can't be used after that.
update private.promo_codes
   set ends_at = '2027-04-30 23:59:59+10',
       valid_until = least(valid_until, '2027-04-30 23:59:59+10')
 where batch = 'early testers';

-- Anyone who already used one gets the same end.
update private.promo_codes
   set plan_ends_at = ends_at
 where ends_at is not null and redeemed_by is not null;

create or replace function public.redeem_promo_code(code text)
 returns table(plan public.plan_id, plan_starts_at timestamptz, plan_ends_at timestamptz)
 language plpgsql security definer set search_path = '' as $$
declare
  hashed text := encode(sha256(convert_to(upper(regexp_replace(code, '[^A-Za-z0-9]', '', 'g')), 'UTF8')), 'hex');
  found_code private.promo_codes;
  starts timestamptz;
  ends timestamptz;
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
  starts := greatest(now(), coalesce((select a.free_access_until from public.app_settings a), now()));
  ends := coalesce(found_code.ends_at, starts + make_interval(months => coalesce(found_code.months, 0)));
  if not found or found_code.redeemed_by is not null or found_code.valid_until < now() or ends <= starts then
    -- Count the miss and return no row, rather than raising, so the count is kept.
    insert into private.promo_attempts (user_id) values (auth.uid());
    return;
  end if;

  update private.promo_codes c
     set redeemed_by = auth.uid(), redeemed_at = now(), plan_starts_at = starts, plan_ends_at = ends
   where c.code_hash = hashed
  returning c.plan, c.plan_starts_at, c.plan_ends_at into plan, plan_starts_at, plan_ends_at;
  return next;
end;
$$;
