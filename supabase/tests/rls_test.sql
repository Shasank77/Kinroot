-- Row-level security and plan-limit tests. Run after the migrations:
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/rls_test.sql
-- Each block raises an exception if a check fails.

\set ON_ERROR_STOP 1

-- Plan limits are tested as they will be after the launch offer ends.
update public.app_settings set free_access_until = now() - interval '1 day';

-- Two separate households, each made by its own adult.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select public.create_household('Sam''s home', 'Sam') as h1 \gset
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
select public.create_household('Other home', 'Alex') as h2 \gset

-- Sam sees only their own household.
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert (select count(*) from public.households) = 1, 'Sam should see exactly one household';
  assert (select count(*) from public.members) = 1, 'Sam should see only their own members';
  assert (select count(*) from public.shopping_lists) = 1, 'create_household makes a shopping list';
end $$;

-- Sam adds three dependents; the fourth is over the Free limit.
insert into public.members (household_id, name, kind) values
  (:'h1', 'Mia', 'kid'), (:'h1', 'Leo', 'teen'), (:'h1', 'Biscuit', 'pet');
do $$ begin
  begin
    insert into public.members (household_id, name, kind)
    select household_id, 'Nan', 'other' from public.members limit 1;
    raise exception 'expected the dependent limit to block a 4th dependent';
  exception when check_violation then null;
  end;
end $$;

-- Sam cannot add members to someone else's household.
select set_config('test.h2', :'h2', false);
do $$ begin
  begin
    insert into public.members (household_id, name, kind)
    values (current_setting('test.h2')::uuid, 'Intruder', 'kid');
    raise exception 'expected RLS to block writing into another household';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Jobs: Free allows one; work stays private to its owner.
insert into public.jobs (household_id, member_id, name, base_rate)
select household_id, id, 'Corner Cafe', 29.50 from public.members where kind = 'adult';
do $$ begin
  begin
    insert into public.jobs (household_id, member_id, name)
    select household_id, id, 'Second job' from public.members where kind = 'adult';
    raise exception 'expected the Free plan to allow only one job';
  exception when check_violation then null;
  end;
end $$;

-- Rideshare, delivery and freelance jobs.
do $$ begin
  update public.jobs set kind = 'client', work_type = 'rideshare';
  assert (select work_type from public.jobs) = 'rideshare', 'a job can be rideshare work';
  begin
    update public.jobs set work_type = 'racing';
    raise exception 'expected only known kinds of work';
  exception when check_violation then null;
  end;
  update public.jobs set kind = 'employer', work_type = null;
end $$;

insert into public.rate_rules (job_id, kind, multiplier)
select id, 'sunday', 1.5 from public.jobs;

insert into public.work_entries (household_id, member_id, job_id, starts_at, ends_at)
select j.household_id, j.member_id, j.id, '2026-12-24 12:00+11', '2026-12-24 16:00+11' from public.jobs j;

-- A second adult joins Sam's household with an invite code.
reset role; -- invites here come from the server; who may invite is tested below
insert into public.household_invites (household_id, code, access) values (:'h1', 'JOINME01', 'full');
set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
select public.join_household('joinme01', 'Priya');
do $$ begin
  assert (select count(*) from public.members) = 5, 'Priya should see all 5 household members';
  assert (select count(*) from public.jobs) = 0, 'Priya must not see Sam''s jobs';
  assert (select count(*) from public.work_entries) = 0, 'Priya must not see Sam''s work entries';
  assert (select count(*) from public.rate_rules) = 0, 'Priya must not see Sam''s pay rates';
  assert (select count(*) from public.household_busy_blocks(
    (select household_id from public.members limit 1), '2026-12-24', '2026-12-25')) = 1,
    'Priya should see Sam''s busy block on the timeline';
end $$;

-- Member guards: a teen with a login cannot promote themselves, and
-- nobody can link a login or move a member by editing the row.
select id as leo from public.members where name = 'Leo' \gset
reset role;
insert into public.household_invites (household_id, code, kind, member_id) values (:'h1', 'TEENLEO1', 'teen', :'leo');
set role authenticated;
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
select public.join_household('TEENLEO1', 'Leo');
do $$ begin
  update public.members set colour = '#0EA5E9' where name = 'Leo';
  assert (select colour from public.members where name = 'Leo') = '#0EA5E9', 'a teen can edit their own details';
  update public.members set brief_time = '06:45', evening_brief_time = '20:00' where name = 'Leo';
  assert (select evening_brief_time from public.members where name = 'Leo') = '20:00', 'a teen can set their own brief times';
  begin
    update public.members set kind = 'kid' where name = 'Leo';
    raise exception 'expected a teen to be blocked from changing their kind';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.members set archived_at = now() where name = 'Leo';
    raise exception 'expected a teen to be blocked from removing themselves';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$ begin
  begin
    update public.members set user_id = '55555555-5555-5555-5555-555555555555' where name = 'Mia';
    raise exception 'expected linking a login by edit to be blocked';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.members set kind = 'adult' where name = 'Mia';
    raise exception 'expected turning a kid into an adult to be blocked';
  exception when check_violation then null;
  end;
  update public.members set kind = 'other' where name = 'Mia';
  update public.members set kind = 'kid' where name = 'Mia';
end $$;

-- Calendar: adults add events, everyone in the household reads them, teens cannot change them.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
insert into public.events (household_id, title, starts_at, repeat_rule)
values (:'h1', 'Football training', '2026-12-24 16:30+11', 'FREQ=WEEKLY;BYDAY=TU,TH');
select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
do $$ begin
  assert (select count(*) from public.events) = 1, 'a teen in the household can read events';
  begin
    insert into public.events (household_id, title, starts_at)
    select household_id, 'Party', now() from public.events limit 1;
    raise exception 'expected a teen to be blocked from adding events';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Routines: editors set them up, helpers tick their steps, nobody names people from another household.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
select id as mia from public.members where name = 'Mia' \gset
select id as priya from public.members where name = 'Priya' \gset
insert into public.routines (household_id, member_id, name) values (:'h1', :'mia', 'Morning') returning id as routine \gset
insert into public.routine_items (household_id, routine_id, title, helper_member_id)
values (:'h1', :'routine', 'Brush teeth', :'leo') returning id as step \gset
insert into public.routine_items (household_id, routine_id, title, helper_member_id)
values (:'h1', :'routine', 'Pack bag', :'priya') returning id as priyastep \gset
select set_config('test.priyastep', :'priyastep', false);
insert into public.activities (household_id, member_id, title, starts_at, helper_member_id)
values (:'h1', :'mia', 'Swimming', '2026-12-23 16:00+11', :'priya');
select set_config('test.step', :'step', false);
select set_config('test.routine', :'routine', false);
select set_config('test.mia', :'mia', false);

select set_config('request.jwt.claim.sub', '44444444-4444-4444-4444-444444444444', false);
do $$ begin
  insert into public.routine_checks (household_id, routine_item_id, on_date)
  select household_id, id, '2026-12-23' from public.routine_items where id = current_setting('test.step')::uuid;
  assert (select count(*) from public.routine_checks) = 1, 'a teen can tick a routine step they help with';
  begin
    insert into public.routine_checks (household_id, routine_item_id, on_date)
    select household_id, id, '2026-12-23' from public.routine_items where id = current_setting('test.priyastep')::uuid;
    raise exception 'expected view access to be blocked from ticking someone else''s step';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.routine_items (household_id, routine_id, title)
    select household_id, id, 'Sneaky step' from public.routines where id = current_setting('test.routine')::uuid;
    raise exception 'expected a teen to be blocked from adding routine steps';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  begin
    insert into public.activities (household_id, member_id, title, starts_at)
    select id, current_setting('test.mia')::uuid, 'Borrowed kid', now() from public.households limit 1;
    raise exception 'expected naming a member of another household to be blocked';
  exception when check_violation then null;
  end;
end $$;

-- Alex, in the other household, sees none of it.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.members) = 1, 'Alex should only see their own member';
  assert (select count(*) from public.events) = 0, 'Alex must not see another household''s events';
  assert (select count(*) from public.household_busy_blocks(
    (select id from public.households where name = 'Sam''s home'), '2026-12-24', '2026-12-25')) = 0,
    'Alex must not see Sam''s busy blocks';
end $$;

-- A Plus subscription (written by the server) lifts the job limit to 5.
reset role;
insert into public.subscriptions (user_id, plan, status)
values ('11111111-1111-1111-1111-111111111111', 'plus', 'trialing');
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
insert into public.jobs (household_id, member_id, name)
select household_id, id, 'Harbour St bathroom' from public.members
 where user_id = '11111111-1111-1111-1111-111111111111';
do $$ begin
  assert (select count(*) from public.jobs) = 2, 'Plus should allow a second job';
end $$;

-- Anonymous visitors see nothing.
set role anon;
select set_config('request.jwt.claim.sub', '', false);
do $$ begin
  begin
    perform count(*) from public.households;
    raise exception 'anon must not read households';
  exception when insufficient_privilege then null;
  end;
end $$;

reset role;

-- Public holidays: loaded for every state and readable by anyone signed in.
set role authenticated;
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$ begin
  assert (select count(*) from public.public_holidays where state = 'NSW' and on_date between '2026-01-01' and '2026-12-31') = 13,
    'NSW should have 13 public holidays in 2026';
  assert (select count(distinct state) from public.public_holidays) = 8, 'every state and territory should have holidays';
  assert exists (select 1 from public.public_holidays where state = 'QLD' and on_date = '2027-10-04' and name = 'King''s Birthday'),
    'QLD King''s Birthday 2027 should be loaded';
end $$;
reset role;

-- Review fixes (23 Dec 2026), in a household of their own.
-- 1. Someone removed from a household can rejoin with a new invite.
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', false);
select public.create_household('Rejoin home', 'Rita') as h3 \gset
reset role;
insert into public.household_invites (household_id, code, kind) values (:'h3', 'REJOIN01', 'adult');
set role authenticated;
select set_config('request.jwt.claim.sub', '77777777-7777-7777-7777-777777777777', false);
select public.join_household('REJOIN01', 'Ravi');
select set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', false);
select id as ravi from public.members where name = 'Ravi' \gset
select id as rita from public.members where name = 'Rita' \gset
insert into public.tasks (household_id, title, member_ids) values
  (:'h3', 'Ravi only', array[:'ravi']::uuid[]), (:'h3', 'Both', array[:'ravi', :'rita']::uuid[]);
insert into public.events (household_id, title, starts_at, member_ids) values (:'h3', 'Dinner', now(), array[:'ravi', :'rita']::uuid[]);
insert into public.activities (household_id, member_id, title, starts_at, helper_member_id) values
  (:'h3', :'rita', 'Choir', now(), :'ravi'), (:'h3', :'ravi', 'Football', now(), null);
insert into public.routines (household_id, member_id, name) values (:'h3', :'rita', 'Evening') returning id as evening \gset
insert into public.routine_items (household_id, routine_id, title, helper_member_id) values (:'h3', :'evening', 'Dishes', :'ravi');
insert into public.routines (household_id, member_id, name) values (:'h3', :'ravi', 'Gym');
update public.members set archived_at = now() where name = 'Ravi';
do $$ declare rita uuid := (select id from public.members where name = 'Rita'); begin
  assert (select array_agg(title) from public.tasks) = array['Both'], 'a task only for them goes with them';
  assert (select member_ids from public.tasks) = array[rita], 'their name comes off shared tasks';
  assert (select member_ids from public.events) = array[rita], 'and off events';
  assert (select array_agg(title) from public.activities) = array['Choir'], 'their own activities are hidden';
  assert (select helper_member_id from public.activities) is null, 'they no longer help with activities';
  assert (select array_agg(name) from public.routines) = array['Evening'], 'their own routines are hidden';
  assert (select helper_member_id from public.routine_items where title = 'Dishes') is null, 'they no longer help with routines';
end $$;
reset role;
insert into public.household_invites (household_id, code, kind) values (:'h3', 'REJOIN02', 'adult');
set role authenticated;
select set_config('request.jwt.claim.sub', '77777777-7777-7777-7777-777777777777', false);
select public.join_household('REJOIN02', 'Ravi again');
do $$ begin
  assert (select count(*) from public.members where name = 'Ravi again' and archived_at is null) = 1,
    'a removed adult should be able to rejoin with a new invite';
  assert (select count(*) from public.activities where title = 'Football') = 1, 'their activities come back when they rejoin';
  assert (select count(*) from public.routines where name = 'Gym') = 1, 'and their routines';
end $$;

-- 3. Bringing back a removed dependent still counts toward the Free limit.
select set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', false);
insert into public.members (household_id, name, kind) values
  (:'h3', 'Kid one', 'kid'), (:'h3', 'Kid two', 'kid'), (:'h3', 'Kid three', 'other');
update public.members set archived_at = now() where name = 'Kid three';
insert into public.members (household_id, name, kind) values (:'h3', 'Kid four', 'other');
do $$ begin
  begin
    update public.members set archived_at = null where name = 'Kid three';
    raise exception 'expected bringing back a 4th dependent to be blocked on Free';
  exception when check_violation then null;
  end;
  begin
    insert into public.members (household_id, name, kind, archived_at)
    select household_id, 'Hidden kid', 'other', now() from public.members where name = 'Kid one';
    update public.members set archived_at = null where name = 'Hidden kid';
    raise exception 'expected a dependent added as removed and then restored to be blocked';
  exception when check_violation then null;
  end;
end $$;

-- 2. Family plan: the owner and accepted members can read their group.
reset role;
insert into public.family_groups (owner_user_id) values ('66666666-6666-6666-6666-666666666666') returning id as fg \gset
insert into public.family_group_members (group_id, user_id, accepted_at)
values (:'fg', '77777777-7777-7777-7777-777777777777', now());
set role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', false);
do $$ begin
  assert (select count(*) from public.family_groups) = 1, 'the owner should read their family group';
  assert (select count(*) from public.family_group_members) = 1, 'the owner should read the group''s members';
end $$;
select set_config('request.jwt.claim.sub', '77777777-7777-7777-7777-777777777777', false);
do $$ begin
  assert (select count(*) from public.family_groups) = 1, 'a member should read their family group';
  assert (select count(*) from public.family_group_members) = 1, 'a member should read their own membership';
end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.family_groups) = 0, 'others must not read the family group';
  assert (select count(*) from public.family_group_members) = 0, 'others must not read its members';
end $$;
reset role;

-- Launch offer: while it runs, Free adults get Pro limits.
reset role;
update public.app_settings set free_access_until = now() + interval '30 days';
set role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', false);
do $$ begin
  assert (select plan from public.my_plan()) = 'pro', 'everyone should get Pro during the launch offer';
  update public.members set archived_at = null where name = 'Kid three';
  assert (select count(*) from public.members where kind <> 'adult' and archived_at is null) = 4,
    'the launch offer should lift the dependent limit';
end $$;

-- Promo codes: 3 months of Pro after the offer ends, one use each, one per person.
reset role;
insert into private.promo_codes (code_hash, valid_until, batch) values
  (encode(sha256(convert_to('KINTEST2345', 'UTF8')), 'hex'), now() + interval '1 year', 'test'),
  (encode(sha256(convert_to('KINTEST6789', 'UTF8')), 'hex'), now() + interval '1 year', 'test');
set role authenticated;
select set_config('request.jwt.claim.sub', '77777777-7777-7777-7777-777777777777', false);
do $$
declare r record;
begin
  assert not exists (select 1 from public.redeem_promo_code('KIN-NOPE-0000')), 'an unknown code should not work';
  select * into r from public.redeem_promo_code(' kin-test-2345 ');
  assert r.plan = 'pro', 'a promo code should give Pro';
  assert r.plan_starts_at >= (select free_access_until from public.app_settings) - interval '1 second',
    'promo Pro should start when the launch offer ends';
  assert r.plan_ends_at = r.plan_starts_at + interval '3 months', 'promo Pro should last 3 months';
  begin
    perform public.redeem_promo_code('KIN-TEST-6789');
    raise exception 'expected one promo code per person';
  exception when check_violation then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', false);
do $$ begin
  assert not exists (select 1 from public.redeem_promo_code('KIN-TEST-2345')), 'a used code should not work again';
  assert (select count(*) from public.app_settings) = 1, 'signed-in people can read the offer date';
end $$;
reset role;
-- After the offer ends, the promo code keeps its owner on Pro.
update public.app_settings set free_access_until = now() - interval '1 minute';
update private.promo_codes set plan_starts_at = now() - interval '1 minute', plan_ends_at = now() + interval '3 months'
 where redeemed_by = '77777777-7777-7777-7777-777777777777';
do $$ begin
  assert private.effective_plan('77777777-7777-7777-7777-777777777777') = 'pro', 'promo Pro should apply after the offer';
  assert private.effective_plan('66666666-6666-6666-6666-666666666666') = 'free', 'without a code it should be Free again';
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub', '66666666-6666-6666-6666-666666666666', false);
do $$ begin
  begin
    perform 1 from private.promo_codes;
    raise exception 'expected the promo code list to be out of reach';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Account deletion. Ana makes a household with a kid; Ben joins with an invite.
reset role;
insert into auth.users (id, email) values
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'ana@example.com'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'ben@example.com');
insert into public.subscriptions (user_id, plan, status)
values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'plus', 'active');
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
select public.create_household('Delete home', 'Ana') as hd \gset
insert into public.members (household_id, name, kind) values (:'hd', 'Kit', 'kid');
reset role; -- invites here come from the server; who may invite is tested below
insert into public.household_invites (household_id, code, access) values (:'hd', 'DELBEN01', 'full');
set role authenticated;
select set_config('request.jwt.claim.sub', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', false);
select public.join_household('DELBEN01', 'Ben');
insert into public.jobs (household_id, member_id, name)
select household_id, id, 'Ben''s job' from public.members where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
insert into public.shopping_items (household_id, list_id, name, added_by)
select l.household_id, l.id, 'Milk', m.id
  from public.shopping_lists l join public.members m on m.household_id = l.household_id
 where m.user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
reset role; -- invites here come from the server; who may invite is tested below
insert into public.household_invites (household_id, code) values (:'hd', 'BENSINV1');
set role authenticated;
do $$ begin
  assert (select deletes_household from public.account_deletion_preview()) = false,
    'Ben leaving should not delete a household Ana is in';
  assert (select other_adults from public.account_deletion_preview()) = 1, 'Ana is the other adult';
  assert (select dependents from public.account_deletion_preview()) = 1, 'Kit is the dependent';
end $$;
select public.delete_my_account();
reset role;
do $$ begin
  assert not exists (select 1 from public.members where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'Ben''s place should be gone';
  assert not exists (select 1 from public.jobs where name = 'Ben''s job'), 'Ben''s own work should be gone';
  assert not exists (select 1 from public.subscriptions where user_id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'Ben''s subscription record should be gone';
  assert not exists (select 1 from auth.users where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'Ben''s login should be gone';
  assert not exists (select 1 from public.household_invites where code = 'BENSINV1'), 'Ben''s unused invite should be gone';
  assert not exists (select 1 from public.household_invites where accepted_by = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'), 'Ben''s id should be off used invites';
  assert exists (select 1 from public.households where name = 'Delete home'), 'the household should stay for Ana';
  assert (select added_by from public.shopping_items where name = 'Milk') is null, 'shared items stay without Ben''s name';
  assert exists (select 1 from public.members where name = 'Kit'), 'Kit stays with Ana';
end $$;
-- Ana is now the last adult, so her deletion takes the whole household.
set role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', false);
do $$ begin
  assert (select deletes_household from public.account_deletion_preview()) = true, 'the last adult deletes the household';
end $$;
select public.delete_my_account();
reset role;
do $$ begin
  assert not exists (select 1 from public.households where name = 'Delete home'), 'the household should be gone';
  assert not exists (select 1 from public.members where name in ('Ana', 'Kit')), 'Ana and Kit should be gone';
  assert not exists (select 1 from public.shopping_items where name = 'Milk'), 'shared items go with the household';
  assert not exists (select 1 from auth.users where id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'), 'Ana''s login should be gone';
  assert exists (select 1 from public.households where name = 'Sam''s home'), 'other households are untouched';
end $$;
-- Nobody signed out can call it.
set role anon;
do $$ begin
  begin
    perform public.delete_my_account();
    raise exception 'expected signed-out callers to be refused';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

-- Access levels set by the primary account holder, and email invites.
reset role;
insert into auth.users (id, email) values
  ('c1111111-1111-1111-1111-111111111111', 'pia@example.com'),
  ('c2222222-2222-2222-2222-222222222222', 'Quinn@Example.com'),
  ('c3333333-3333-3333-3333-333333333333', 'rae@example.com'),
  ('c4444444-4444-4444-4444-444444444444', 'someone@example.com');
set role authenticated;
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
select public.create_household('Access home', 'Pia') as ha \gset
insert into public.members (household_id, name, kind, birthday) values (:'ha', 'Kai', 'kid', '2020-05-01');
insert into public.members (household_id, name, kind) values (:'ha', 'Rae', 'teen') returning id as rae \gset
reset role; -- invites here come from the server; who may invite is tested below
insert into public.household_invites (household_id, code, email, access) values (:'ha', 'QUINN001', ' quinn@example.com ', 'family');
insert into public.household_invites (household_id, code, kind, member_id, access) values (:'ha', 'RAEOWN01', 'teen', :'rae', 'own');
set role authenticated;
insert into public.events (household_id, title, starts_at, member_ids) values
  (:'ha', 'Rae''s recital', '2026-12-28 18:00+11', array[:'rae']::uuid[]),
  (:'ha', 'Household dinner', '2026-12-29 19:00+11', '{}');
do $$ begin
  assert (select primary_user_id from public.households where name = 'Access home') = 'c1111111-1111-1111-1111-111111111111',
    'the person who makes the household is its primary account holder';
  assert (select access from public.members where name = 'Pia') = 'full', 'the primary holder has full access';
  assert (select email from public.household_invites where code = 'QUINN001') = 'quinn@example.com', 'invite emails are stored in lower case';
end $$;

-- Someone else can't take an email invite meant for Quinn.
select set_config('request.jwt.claim.sub', 'c4444444-4444-4444-4444-444444444444', false);
do $$ begin
  assert not exists (select 1 from public.my_invites()), 'an invite shows only for its email address';
  begin
    perform public.accept_email_invite((select id from public.household_invites where code = 'QUINN001'), 'Not Quinn');
    raise exception 'expected someone else to be refused the email invite';
  exception when no_data_found then null;
  end;
end $$;

-- Quinn signs in with the invited address and joins with one tap.
select set_config('request.jwt.claim.sub', 'c2222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select household_name from public.my_invites()) = 'Access home', 'Quinn sees the invite';
  assert (select invited_by from public.my_invites()) = 'Pia', 'the invite says who sent it';
  perform public.accept_email_invite((select id from public.my_invites()), 'Quinn');
  assert (select access from public.members where name = 'Quinn') = 'family', 'Quinn joins with the access in the invite';
  assert (select count(*) from public.events) = 2, 'family access sees every event';
  assert (select birthday from public.members where name = 'Kai') = '2020-05-01', 'family access sees dependents';
  insert into public.shopping_items (household_id, list_id, name)
  select household_id, id, 'Bread' from public.shopping_lists;
  begin
    insert into public.events (household_id, title, starts_at)
    select household_id, 'Quinn''s party', now() from public.events limit 1;
    raise exception 'expected family access to be blocked from adding events';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.members set access = 'full' where name = 'Quinn';
    raise exception 'expected Quinn to be blocked from raising their own access';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Rae joins with the code and own-only access.
select set_config('request.jwt.claim.sub', 'c3333333-3333-3333-3333-333333333333', false);
select public.join_household('RAEOWN01', 'Rae');
do $$ begin
  assert (select count(*) from public.members) = 1, 'own access sees only their own details';
  assert (select count(*) from public.events) = 2, 'own access sees events they are in and ones for the whole household';
  assert (select count(*) from public.shopping_items) = 1, 'own access still sees the shopping list';
  assert (select count(*) from public.households) = 1, 'own access sees the household name';
end $$;

-- The primary holder changes access; nobody else can.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
update public.members set access = 'own' where name = 'Quinn';
select set_config('request.jwt.claim.sub', 'c2222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.members) = 1, 'after the change Quinn sees only their own details';
  assert (select title from public.events) = 'Household dinner', 'and only the event for the whole household';
end $$;
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
do $$ begin
  begin
    update public.members set access = 'family' where name = 'Pia';
    raise exception 'expected the primary holder to keep full access';
  exception when check_violation then null;
  end;
  begin
    update public.households set primary_user_id = 'c2222222-2222-2222-2222-222222222222' where name = 'Access home';
    raise exception 'expected the primary role to move only through transfer_primary';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.transfer_primary((select id from public.members where name = 'Rae'));
    raise exception 'expected the role to go only to an adult';
  exception when check_violation then null;
  end;
end $$;

-- A full-access adult who is not the primary holder can't give full access.
select set_config('request.jwt.claim.sub', '33333333-3333-3333-3333-333333333333', false);
do $$ begin
  begin
    insert into public.household_invites (household_id, code, access)
    select household_id, 'PRIYAFUL', 'full' from public.members where name = 'Priya';
    raise exception 'expected only the primary holder to invite with full access';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Pia hands the household to Quinn, who gets full access.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
select public.transfer_primary((select id from public.members where name = 'Quinn'));
select set_config('request.jwt.claim.sub', 'c2222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select access from public.members where name = 'Quinn') = 'full', 'the new primary holder has full access';
  assert (select primary_user_id from public.households where name = 'Access home') = 'c2222222-2222-2222-2222-222222222222',
    'Quinn is now the primary holder';
  assert (select deletes_household from public.account_deletion_preview()) = false,
    'with Pia still there, Quinn leaving does not delete the household';
end $$;

-- Quinn deletes their account: the role goes back to Pia, the household stays.
select public.delete_my_account();
reset role;
do $$ begin
  assert (select primary_user_id from public.households where name = 'Access home') = 'c1111111-1111-1111-1111-111111111111',
    'the primary role passes to the remaining adult';
  assert exists (select 1 from public.members where name = 'Kai'), 'Kai stays with Pia';
  assert not exists (select 1 from public.members where name = 'Quinn'), 'Quinn is gone';
end $$;

-- Inviting is free, up to 4 adults (no limit on the Family plan or during the launch offer).
insert into auth.users (id, email)
select ('ac000000-0000-0000-0000-00000000000' || n)::uuid, 'filler' || n || '@example.com' from generate_series(1, 3) n;
insert into public.members (household_id, user_id, name, kind)
select :'h1', ('ac000000-0000-0000-0000-00000000000' || n)::uuid, 'Filler ' || n, 'adult'
  from generate_series(1, 4 - (select count(*)::int from public.members where household_id = :'h1' and kind = 'adult' and archived_at is null)) n;
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
select set_config('test.h1', :'h1', false);
do $$ begin
  assert not (select adults from public.invite_room(current_setting('test.h1')::uuid)), 'four adults fill a free household';
  begin
    insert into public.household_invites (household_id) values (current_setting('test.h1')::uuid);
    raise exception 'expected a 5th adult to need the Family plan';
  exception when check_violation then null;
  end;
end $$;
reset role;
update public.app_settings set free_access_until = now() + interval '1 day';
set role authenticated;
do $$ begin
  assert (select adults from public.invite_room(current_setting('test.h1')::uuid)), 'the launch offer lifts the adult limit';
  insert into public.household_invites (household_id) values (current_setting('test.h1')::uuid);
end $$;
reset role;
update public.app_settings set free_access_until = now() - interval '1 day';
insert into public.subscriptions (user_id, plan, status)
values ('c1111111-1111-1111-1111-111111111111', 'family', 'active');
set role authenticated;
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
select set_config('test.ha', :'ha', false);
do $$ begin
  assert (select adults from public.invite_room(current_setting('test.ha')::uuid)), 'the Family plan has no adult limit';
  insert into public.household_invites (household_id, email) values (current_setting('test.ha')::uuid, 'new@example.com');
end $$;
reset role;

-- Permissions per person and area, set by the primary account holder (Pia).
insert into auth.users (id, email) values
  ('e1111111-1111-1111-1111-111111111111', 'uma@example.com'),
  ('e2222222-2222-2222-2222-222222222222', 'second-uma@example.com');
insert into public.household_invites (household_id, code, access) values
  (:'ha', 'UMAFAM01', 'family'), (:'ha', 'UMAFAM02', 'family'), (:'ha', 'FULLCODE', 'full');
set role authenticated;
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
select public.join_household('UMAFAM01', 'Uma');
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
select id as uma from public.members where name = 'Uma' \gset
select id as kai from public.members where name = 'Kai' \gset
select set_config('test.uma', :'uma', false), set_config('test.kai', :'kai', false);
insert into public.routines (household_id, member_id, name) values (:'ha', :'kai', 'Bedtime') returning id as bedtime \gset
insert into public.routine_items (household_id, routine_id, title) values (:'ha', :'bedtime', 'Bath');
insert into public.activities (household_id, member_id, title, starts_at) values (:'ha', :'kai', 'Ballet', now());
insert into public.activities (household_id, member_id, title, starts_at) values (:'ha', :'uma', 'Choir', now());
insert into public.jobs (household_id, member_id, name)
select household_id, id, 'Clinic' from public.members where name = 'Pia';
insert into public.work_entries (household_id, member_id, job_id, starts_at, ends_at)
select j.household_id, j.member_id, j.id, '2026-12-24 12:00+11', '2026-12-24 16:00+11' from public.jobs j;

insert into public.tasks (household_id, title, member_ids) values
  (:'ha', 'For Uma', array[:'uma']::uuid[]), (:'ha', 'For Kai', array[:'kai']::uuid[]);

-- A routine's steps, or a job's rates, are replaced together: when one is refused, the old ones stay.
select set_config('test.bedtime', :'bedtime', false);
do $$
declare
  ha uuid := current_setting('test.ha'); kai uuid := current_setting('test.kai');
  bedtime uuid := current_setting('test.bedtime'); clinic uuid; made uuid;
begin
  begin
    perform public.save_routine(ha, bedtime, kai, 'Changed', '{1}', '[{"title": "Story"}, {"title": ""}]');
    raise exception 'expected an empty step to be refused';
  exception when check_violation then null;
  end;
  assert (select name from public.routines where id = bedtime) = 'Bedtime', 'a failed save keeps the routine';
  assert (select array_agg(title) from public.routine_items where routine_id = bedtime) = array['Bath'], 'a failed save keeps the steps';

  assert public.save_routine(ha, bedtime, kai, 'Bedtime', '{1,2}', '[{"title": "Bath", "at_time": "18:30"}, {"title": "Story", "at_time": null}]') = bedtime,
    'saving returns the routine';
  assert (select array_agg(title order by sort_order) from public.routine_items where routine_id = bedtime) = array['Bath', 'Story'], 'steps keep their order';
  assert (select at_time from public.routine_items where routine_id = bedtime and title = 'Bath') = '18:30', 'steps keep their time';

  made := public.save_routine(ha, null, kai, 'Morning', '{0,6}', '[]');
  assert (select days_of_week from public.routines where id = made) = '{0,6}', 'saving can make a new routine';
  delete from public.routines where id = made;

  select id into clinic from public.jobs where name = 'Clinic';
  perform public.save_rate_rules(clinic, '[{"kind": "sunday", "multiplier": 1.5}]');
  begin
    perform public.save_rate_rules(clinic, '[{"kind": "saturday", "multiplier": 1.25}, {"kind": "sunday"}]');
    raise exception 'expected a rate with no value to be refused';
  exception when check_violation then null;
  end;
  assert (select array_agg(kind::text) from public.rate_rules where job_id = clinic) = array['sunday'], 'a failed save keeps the rates';
  perform public.save_rate_rules(clinic, '[{"kind": "night", "fixed_rate": 40, "night_start": "22:00", "night_end": "06:00"}]');
  assert (select fixed_rate from public.rate_rules where job_id = clinic and night_start = '22:00') = 40, 'saving replaces the rates';
  perform public.save_rate_rules(clinic, '[{"kind": "afternoon", "multiplier": 1.15, "shift_ends_after": "18:00", "shift_ends_by": "00:00"}]');
  assert (select multiplier from public.rate_rules where job_id = clinic and kind = 'afternoon' and shift_ends_after = '18:00' and shift_ends_by = '00:00') = 1.15, 'afternoon loading keeps its times';
  perform set_config('test.clinic', clinic::text, false);
end $$;

-- View: Uma sees everyone's things and can't change them, her own included.
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
do $$ declare n int; begin
  assert (select count(*) from public.activities) = 2, 'view sees every activity';
  update public.activities set title = 'Changed'; get diagnostics n = row_count;
  assert n = 0, 'view changes no activity';
  assert (select count(*) from public.tasks) = 2, 'view sees every task';
  update public.tasks set done_at = now() where title = 'For Kai'; get diagnostics n = row_count;
  assert n = 0, 'view can''t tick someone else''s task';
  delete from public.events; get diagnostics n = row_count;
  assert n = 0, 'view deletes no event';
  begin
    perform public.save_routine(current_setting('test.ha')::uuid, current_setting('test.bedtime')::uuid, current_setting('test.kai')::uuid, 'Changed', '{1}', '[]');
    raise exception 'expected view on routines not to save one';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.save_rate_rules(current_setting('test.clinic')::uuid, '[{"kind": "sunday", "multiplier": 3}]');
    raise exception 'expected pay rates to be saved by their owner only';
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.household_busy_blocks(current_setting('test.ha')::uuid, '2026-12-24', '2026-12-25')) = 1,
    'view on work times shows Pia''s busy time';
  begin
    update public.members set can_calendar = 'edit' where name = 'Uma';
    raise exception 'expected Uma to be blocked from raising her own permissions';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Calendar edit, no routines, own schedules, shopping view, own work times.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
update public.members set can_calendar = 'edit', can_routines = 'none', can_schedules = 'own',
       can_shopping = 'view', can_work_times = 'own', can_tasks = 'own' where name = 'Uma';
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
do $$ declare n int; begin
  insert into public.events (household_id, title, starts_at) values (current_setting('test.ha')::uuid, 'Uma''s party', now());
  update public.events set title = 'Uma''s big party' where title = 'Uma''s party'; get diagnostics n = row_count;
  assert n = 1, 'calendar edit changes events';
  assert (select count(*) from public.routines) = 0, 'no access hides routines';
  assert (select count(*) from public.routine_items) = 0, 'no access hides routine steps';
  assert (select title from public.activities) = 'Choir', 'own sees only their own activities';
  update public.activities set title = 'Changed'; get diagnostics n = row_count;
  assert n = 0, 'own is for seeing, not changing';
  assert (select count(*) from public.shopping_items) = 1, 'shopping view sees the list';
  update public.shopping_items set checked_at = now(); get diagnostics n = row_count;
  assert n = 0, 'shopping view can''t tick';
  assert (select title from public.tasks) = 'For Uma', 'own on tasks sees only what they are given';
  assert (select count(*) from public.household_busy_blocks(current_setting('test.ha')::uuid, '2026-12-24', '2026-12-25')) = 0,
    'own on work times hides Pia''s busy time';
  begin
    insert into public.members (household_id, name, kind) values (current_setting('test.ha')::uuid, 'Pet', 'pet');
    raise exception 'expected calendar edit not to reach people';
  exception when insufficient_privilege then null;
  end;
  update public.members set colour = '#0EA5E9' where name = 'Uma'; get diagnostics n = row_count;
  assert n = 1, 'everyone edits their own details';
end $$;

-- Tasks edit on its own lets Uma assign to others.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
update public.members set can_tasks = 'edit' where name = 'Uma';
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
insert into public.tasks (household_id, title, member_ids) values (:'ha', 'From Uma', array[:'kai']::uuid[]);

-- Editing people doesn't let Uma set permissions, find Pia's invites, or give more than she has.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
update public.shopping_items set checked_at = now();
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert (select times from public.usual_items) = 1, 'shopping view sees what is often bought';
  update public.shopping_lists set quick_picks = array['Tea'];
  assert (select quick_picks from public.shopping_lists) is null, 'shopping view doesn''t change quick picks';
end $$;
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
update public.shopping_items set checked_at = null;
update public.shopping_items set checked_at = now();
update public.members set can_people = 'edit', can_shopping = 'none' where name = 'Uma';
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
do $$ declare n int; begin
  assert (select count(*) from public.usual_items) = 0, 'no access hides what is often bought';
  update public.members set birthday = '2020-05-02' where name = 'Kai'; get diagnostics n = row_count;
  assert n = 1, 'people edit changes details';
  assert (select count(*) from public.shopping_lists) = 0, 'no access hides the shopping list';
  assert (select count(*) from public.household_invites) = 0, 'invites made by someone else stay hidden';
  begin
    update public.members set can_calendar = 'none' where name = 'Rae';
    raise exception 'expected only the primary holder to set permissions';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.household_invites (household_id, access) values (current_setting('test.ha')::uuid, 'family');
    raise exception 'expected Uma not to give more than she has';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Choosing a starting point fills in every area; removed people come back with what the invite says.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
do $$ begin
  begin
    update public.members set can_calendar = 'none' where name = 'Pia';
    raise exception 'expected the primary holder to keep everything';
  exception when check_violation then null;
  end;
  update public.members set access = 'own' where name = 'Uma';
  assert (select (can_people, can_calendar, can_shopping)::text from public.members where name = 'Uma') = '(own,own,edit)',
    'a starting point fills in the areas';
  update public.members set access = 'family' where name = 'Uma';
  update public.members set can_calendar = 'edit', can_people = 'edit' where name = 'Uma';
  update public.members set archived_at = now() where name = 'Uma';
end $$;
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert (select count(*) from public.events) = 0, 'someone removed sees nothing';
end $$;
select public.join_household('UMAFAM02', 'Uma');
do $$ begin
  assert (select (can_people, can_calendar)::text from public.members where name = 'Uma') = '(view,view)',
    'rejoining gives what the invite says, not the old levels';
end $$;

-- The primary role brings every permission with it.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
update public.members set access = 'full', can_calendar = 'none' where name = 'Uma';
select public.transfer_primary(:'uma');
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert (select can_calendar from public.members where name = 'Uma') = 'edit', 'the new primary holder can do everything';
  update public.members set can_calendar = 'view' where name = 'Pia';
  assert (select can_calendar from public.members where name = 'Pia') = 'view', 'and sets the previous holder''s permissions';
end $$;
reset role;

delete from public.tasks; -- the checks below count every notification

-- Family tasks: Tess (primary) assigns to Will (family), Dot (own items) and
-- Kit, who has no sign-in. Each person with a sign-in is notified.
create schema if not exists net; -- stands in for pg_net, which plain Postgres doesn't have
create table net.sent (url text, body jsonb);
create function net.http_post(url text, body jsonb) returns bigint
language sql as $$ insert into net.sent values (url, body); select 1::bigint $$;

set role authenticated;
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
select public.create_household('Task home', 'Tess') as ht \gset
insert into public.members (household_id, name, kind) values (:'ht', 'Kit', 'kid');
reset role;
insert into public.household_invites (household_id, code, access) values
  (:'ht', 'TASKWIL1', 'family'), (:'ht', 'TASKDOT1', 'own');
set role authenticated;
select set_config('request.jwt.claim.sub', 'd2222222-2222-2222-2222-222222222222', false);
select public.join_household('TASKWIL1', 'Will');
select public.register_device('ExponentPushToken[will-phone]', 'android');
select set_config('request.jwt.claim.sub', 'd3333333-3333-3333-3333-333333333333', false);
select public.join_household('TASKDOT1', 'Dot');

select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
insert into public.tasks (household_id, title, due_on, due_time, member_ids)
select :'ht', 'Pick up the cake', '2026-12-25', '17:00', array_agg(id) from public.members where name in ('Will', 'Dot', 'Kit', 'Tess');
insert into public.tasks (household_id, title, member_ids)
select :'ht', 'Tess only', array[id] from public.members where name = 'Tess';
do $$ begin
  assert (select count(*) from public.tasks) = 2, 'Tess sees both tasks';
  assert (select created_by from public.tasks where title = 'Tess only') = (select id from public.members where name = 'Tess'),
    'who made a task comes from the sign-in';
  assert (select count(*) from public.notifications) = 0, 'nobody is notified about what they assign themselves';
  begin
    insert into public.tasks (household_id, title, member_ids)
    select household_id, 'Stranger', array[gen_random_uuid()] from public.members limit 1;
    raise exception 'expected only household members to be assigned';
  exception when check_violation then null;
  end;
end $$;

reset role;
do $$ begin
  assert (select count(*) from public.notifications n join public.members m on m.id = n.member_id
           where n.type = 'task_assigned' and m.name in ('Will', 'Dot')) = 2, 'Will and Dot are both notified';
  assert (select count(*) from public.notifications where type = 'task_assigned') = 2, 'Kit has no sign-in, so no notification';
  assert (select count(*) from net.sent) = 1, 'only Will has a phone registered';
  assert (select body -> 0 ->> 'to' from net.sent) = 'ExponentPushToken[will-phone]', 'the push goes to Will''s phone';
  assert (select body -> 0 ->> 'body' from net.sent) = 'Pick up the cake, due Fri 25 Dec at 5:00 pm',
    'the push says what and when, got ' || (select body -> 0 ->> 'body' from net.sent);
end $$;
set role authenticated;

-- Will (family) sees every task, ticks his, and can't change or assign.
select set_config('request.jwt.claim.sub', 'd2222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  assert (select count(*) from public.tasks) = 2, 'family access sees all tasks';
  assert (select title from public.notifications) = 'Tess gave you a task', 'Will reads his own notification only';
  begin
    update public.tasks set title = 'Changed' where title = 'Pick up the cake';
    raise exception 'expected an assigned person not to change the task';
  exception when insufficient_privilege then null;
  end;
  update public.tasks set done_at = now() where title = 'Tess only';
  get diagnostics n = row_count;
  assert n = 0, 'Will cannot tick a task that is not his';
  delete from public.tasks;
  get diagnostics n = row_count;
  assert n = 0, 'Will cannot delete tasks';
  begin
    insert into public.tasks (household_id, title, member_ids)
    select household_id, 'For Tess', array[id] from public.members where name = 'Tess';
    raise exception 'expected Will not to assign tasks to others';
  exception when insufficient_privilege then null;
  end;
  insert into public.tasks (household_id, title, member_ids)
  select household_id, 'Will only', array[id] from public.members where name = 'Will';
  update public.tasks set title = 'Will only, changed' where title = 'Will only';
  begin
    update public.tasks set member_ids = (select array_agg(id) from public.members where name = 'Tess') where title = 'Will only, changed';
    raise exception 'expected Will not to hand his task to someone else';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Dot (own items) sees only the task assigned to them, and can tick it.
select set_config('request.jwt.claim.sub', 'd3333333-3333-3333-3333-333333333333', false);
do $$ begin
  assert (select count(*) from public.tasks) = 1, 'own items sees only assigned tasks';
  update public.tasks set done_at = now();
  assert (select done_by from public.tasks) = (select id from public.members where name = 'Dot'), 'Dot ticked it';
end $$;

-- Ticking clears the others' unread notices. Adding someone notifies only them.
select set_config('request.jwt.claim.sub', 'd2222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.notifications) = 0, 'a done task leaves no unread notice';
end $$;
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
update public.tasks set member_ids = member_ids || (select id from public.members where name = 'Will') where title = 'Tess only';
select set_config('request.jwt.claim.sub', 'd2222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select body from public.notifications) = 'Tess only', 'Will is told about the task he was added to';
  assert (select count(*) from public.devices) = 1, 'Will sees his phone';
end $$;

-- Private tasks: only their person sees or changes them. Tess is the primary
-- holder, and Will gets Edit on tasks to show that it opens nothing.
reset role;
update public.members set can_tasks = 'edit' where name = 'Will' and household_id = :'ht';
set role authenticated;
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
insert into public.tasks (household_id, title, member_ids, is_private)
select :'ht', 'Tess secret', array[id], true from public.members where name = 'Tess';
do $$ begin
  assert (select count(*) from public.tasks where title = 'Tess secret') = 1, 'Tess sees her private task';
  update public.tasks set done_at = now() where title = 'Tess secret';
  assert (select done_at is not null from public.tasks where title = 'Tess secret'), 'and ticks it';
  update public.tasks set done_at = null where title = 'Tess secret';
  begin
    insert into public.tasks (household_id, title, member_ids, is_private)
    select household_id, 'Hidden for Will', array[id], true from public.members where name = 'Will';
    raise exception 'expected nobody to hide a task in someone else''s list';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.tasks set member_ids = member_ids || (select id from public.members where name = 'Will') where title = 'Tess secret';
    raise exception 'expected a private task to stay with one person';
  exception when insufficient_privilege or check_violation then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'd2222222-2222-2222-2222-222222222222', false);
insert into public.tasks (household_id, title, member_ids, is_private)
select :'ht', 'Will secret', array[id], true from public.members where name = 'Will';
do $$
declare n int;
begin
  assert (select count(*) from public.tasks where title = 'Tess secret') = 0, 'Edit on tasks does not open a private one';
  update public.tasks set title = 'Seen' where title = 'Tess secret'; get diagnostics n = row_count;
  assert n = 0, 'nor change it';
  delete from public.tasks where title = 'Tess secret'; get diagnostics n = row_count;
  assert n = 0, 'nor delete it';
  begin
    update public.tasks set is_private = true, member_ids = (select array[id] from public.members where name = 'Tess') where title = 'Tess only';
    raise exception 'expected nobody to make someone else''s task private';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert (select count(*) from public.tasks where title = 'Tess secret') = 1, 'the private task is still there';
  assert (select count(*) from public.tasks where title = 'Will secret') = 0, 'the primary holder does not see one either';
  update public.tasks set is_private = false where title = 'Tess secret';
end $$;
select set_config('request.jwt.claim.sub', 'd2222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.tasks where title = 'Tess secret') = 1, 'turning private off shares it again';
end $$;
-- Live sync can't tell the others about a row they no longer see, so the maker's own row changes instead.
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
select updated_at as tess_seen from public.members where name = 'Tess' and household_id = :'ht' \gset
update public.tasks set title = 'Tess secret', notes = 'Shared' where title = 'Tess secret';
select updated_at = :'tess_seen' as quiet from public.members where name = 'Tess' and household_id = :'ht' \gset
update public.tasks set is_private = true where title = 'Tess secret';
select updated_at > :'tess_seen' as announced from public.members where name = 'Tess' and household_id = :'ht' \gset
select set_config('test.announced', (:'quiet'::boolean and :'announced'::boolean)::text, false);
do $$ begin
  assert current_setting('test.announced')::boolean, 'only turning a task private is announced to the household';
end $$;
reset role;
delete from public.tasks where title in ('Tess secret', 'Will secret');
update public.members set can_tasks = 'view' where name = 'Will' and household_id = :'ht';

set role authenticated;

-- Someone who sees tasks but not everyone's details gets no name from a private one.
reset role;
update public.members set can_tasks = 'view' where name = 'Dot' and household_id = :'ht';
insert into public.members (household_id, name, kind, access) values (:'ht', 'Quinn', 'kid', 'own') returning id as quinn \gset
insert into public.tasks (household_id, title, member_ids, is_private) values (:'ht', 'Quinn secret', array[:'quinn']::uuid[], true);
set role authenticated;
select set_config('request.jwt.claim.sub', 'd3333333-3333-3333-3333-333333333333', false);
select set_config('test.ht', :'ht', false);
do $$ begin
  assert not exists (select 1 from public.people_on_my_plans(current_setting('test.ht')::uuid) where name = 'Quinn'), 'a private task gives nobody''s name away';
end $$;
reset role;
update public.tasks set is_private = false where title = 'Quinn secret';
set role authenticated;
do $$ begin
  assert exists (select 1 from public.people_on_my_plans(current_setting('test.ht')::uuid) where name = 'Quinn'), 'a shared one names its person';
end $$;
reset role;
delete from public.tasks where title = 'Quinn secret';
delete from public.members where id = :'quinn';
update public.members set can_tasks = 'own' where name = 'Dot' and household_id = :'ht';
set role authenticated;

-- The phone moves to whoever signs in on it next.
select set_config('request.jwt.claim.sub', 'd3333333-3333-3333-3333-333333333333', false);
select public.register_device('ExponentPushToken[will-phone]', 'android');
do $$ begin
  assert (select count(*) from public.devices) = 1, 'the phone is now Dot''s';
end $$;

-- Another household sees none of it.
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.tasks) = 0, 'tasks stay inside the household';
end $$;
-- Activity reminders: Dot (view or own only) sets their own on something they
-- can't change, nobody else sees it, and it can't cross households.
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
insert into public.events (household_id, title, starts_at, member_ids)
select :'ht', 'Dentist', '2026-12-28 09:00+11', array_agg(id) from public.members where name in ('Will', 'Dot');
select id as dentist from public.events where title = 'Dentist' \gset
select id as will from public.members where name = 'Will' \gset
select set_config('test.dentist', :'dentist', false), set_config('test.will', :'will', false), set_config('test.ht', :'ht', false);
select set_config('request.jwt.claim.sub', 'd3333333-3333-3333-3333-333333333333', false);
insert into public.activity_reminders (household_id, member_id, event_id, enabled, minutes_before)
select household_id, id, :'dentist', true, 25 from public.members where name = 'Dot';
insert into public.activity_reminders (household_id, member_id, event_id, enabled, minutes_before)
select household_id, id, :'dentist', false, null from public.members where name = 'Dot'
on conflict (member_id, event_id) do update set enabled = excluded.enabled, minutes_before = excluded.minutes_before;
update public.members set reminders_enabled = false, reminder_minutes = 45 where name = 'Dot';
do $$ begin
  assert (select not enabled and minutes_before is null from public.activity_reminders), 'saving again changes the one reminder';
  assert (select reminder_minutes from public.members where name = 'Dot') = 45, 'people set their own usual time';
  begin
    insert into public.activity_reminders (household_id, member_id, event_id, enabled)
    values (current_setting('test.ht')::uuid, current_setting('test.will')::uuid, current_setting('test.dentist')::uuid, true);
    raise exception 'expected no reminders for someone else';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.activity_reminders set minutes_before = 2000;
    raise exception 'expected the longest reminder to be a day';
  exception when check_violation then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert (select count(*) from public.activity_reminders) = 0, 'reminders are private to each person';
end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  begin
    insert into public.activity_reminders (household_id, member_id, event_id, enabled)
    select household_id, id, current_setting('test.dentist')::uuid, true from public.members where user_id = auth.uid();
    raise exception 'expected no reminders on another household''s event';
  exception when check_violation then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
delete from public.events where title = 'Dentist';
reset role;
do $$ begin
  assert (select count(*) from public.activity_reminders) = 0, 'reminders go with the event';
end $$;
set role authenticated;

-- Steps inside a plan: whoever is on it ticks them, a day at a time, and only its own steps.
insert into public.events (household_id, title, starts_at, repeat_rule, member_ids, steps)
select :'ht', 'School run', '2026-12-28 08:00+11', 'FREQ=DAILY', array[id], '{Bag,Lunch}' from public.members where name = 'Dot';
insert into public.events (household_id, title, starts_at, member_ids, steps)
select :'ht', 'Will only', '2026-12-28 08:00+11', array[id], '{Keys}' from public.members where name = 'Will';
insert into public.events (household_id, title, starts_at, steps) values (:'ht', 'Picnic', '2026-12-28 12:00+11', '{Rug}');
select set_config('test.run', id::text, false) from public.events where title = 'School run';
select set_config('test.willonly', id::text, false) from public.events where title = 'Will only';
select set_config('test.picnic', id::text, false) from public.events where title = 'Picnic';
do $$ begin
  begin
    update public.events set steps = array[repeat('x', 81)] where title = 'Picnic';
    raise exception 'expected steps to stay short';
  exception when check_violation then null;
  end;
  begin
    update public.events set steps = array_fill('x'::text, array[21]) where title = 'Picnic';
    raise exception 'expected no more than 20 steps';
  exception when check_violation then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'd3333333-3333-3333-3333-333333333333', false);
insert into public.plan_checks (household_id, event_id, on_date, step, done_by) values
  (:'ht', current_setting('test.run')::uuid, '2026-12-28', 'Bag', current_setting('test.will')::uuid),
  (:'ht', current_setting('test.picnic')::uuid, '2026-12-28', 'Rug', null);
insert into public.plan_checks (household_id, event_id, on_date, step) values
  (:'ht', current_setting('test.run')::uuid, '2026-12-28', 'Bag'),
  (:'ht', current_setting('test.run')::uuid, '2026-12-29', 'Bag')
on conflict (event_id, on_date, step) do nothing;
do $$ begin
  assert (select count(*) from public.plan_checks where step = 'Bag') = 2, 'one tick for each day';
  assert (select count(*) from public.plan_checks c join public.members m on m.id = c.done_by where m.name = 'Dot') = 3,
    'a tick is by whoever made it';
  begin
    insert into public.plan_checks (household_id, event_id, on_date, step)
    values (current_setting('test.ht')::uuid, current_setting('test.run')::uuid, '2026-12-28', 'Homework');
    raise exception 'expected only steps the plan has';
  exception when check_violation then null;
  end;
  begin
    insert into public.plan_checks (household_id, event_id, on_date, step)
    values (current_setting('test.ht')::uuid, current_setting('test.willonly')::uuid, '2026-12-28', 'Keys');
    raise exception 'expected no ticks on someone else''s plan';
  exception when insufficient_privilege or check_violation then null;
  end;
  begin
    update public.events set steps = '{Nothing}' where title = 'School run';
    assert (select steps from public.events where title = 'School run') = '{Bag,Lunch}', 'ticking is not changing the plan';
  exception when insufficient_privilege then null;
  end;
end $$;
delete from public.plan_checks where step = 'Rug';
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.plan_checks) = 0, 'ticks stay inside the household';
  begin
    insert into public.plan_checks (household_id, event_id, on_date, step)
    values (current_setting('test.ht')::uuid, current_setting('test.run')::uuid, '2026-12-28', 'Lunch');
    raise exception 'expected no ticks from another household';
  exception when insufficient_privilege or check_violation then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert (select count(*) from public.plan_checks) = 2, 'the family sees the ticks';
end $$;
delete from public.events where title in ('School run', 'Will only', 'Picnic');
reset role;
do $$ begin
  assert (select count(*) from public.plan_checks) = 0, 'ticks go with the plan';
end $$;
set role authenticated;

-- A task's reminder for everyone is set by whoever edits tasks. Dot, who can
-- only tick it, sets just their own.
insert into public.tasks (household_id, title, due_on, due_time, member_ids, remind, remind_minutes)
select :'ht', 'Post the parcel', '2026-12-28', '17:00', array[id], true, 30 from public.members where name = 'Dot';
select set_config('request.jwt.claim.sub', 'd3333333-3333-3333-3333-333333333333', false);
do $$ begin
  begin
    update public.tasks set remind = false where title = 'Post the parcel';
    raise exception 'expected only task editors to change the reminder for everyone';
  exception when insufficient_privilege then null;
  end;
end $$;
insert into public.activity_reminders (household_id, member_id, task_id, enabled)
select t.household_id, m.id, t.id, false from public.tasks t, public.members m where t.title = 'Post the parcel' and m.name = 'Dot';
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
update public.tasks set remind_minutes = 45 where title = 'Post the parcel';
delete from public.tasks where title = 'Post the parcel';

-- Dot deletes their account: their name comes off tasks and events, and a
-- task given only to Dot goes with them.
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
insert into public.tasks (household_id, title, member_ids)
select :'ht', 'Dot only', array[id] from public.members where name = 'Dot';
insert into public.events (household_id, title, starts_at, member_ids)
select :'ht', 'Swimming', '2026-12-27 09:00+11', array_agg(id) from public.members where name in ('Will', 'Dot');
select set_config('request.jwt.claim.sub', 'd3333333-3333-3333-3333-333333333333', false);
select public.delete_my_account();
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert not exists (select 1 from public.members where name = 'Dot'), 'Dot has left';
  assert not exists (select 1 from public.tasks where title = 'Dot only'), 'a task only Dot had goes with them';
  assert (select cardinality(member_ids) from public.tasks where title = 'Pick up the cake') = 3,
    'Dot is off the shared task, the others stay';
  assert (select done_by from public.tasks where title = 'Pick up the cake') is null, 'who ticked it is cleared';
  assert (select member_ids from public.events where title = 'Swimming') = (select array[id] from public.members where name = 'Will'),
    'Dot is off the event, Will stays';
  assert not exists (select 1 from public.tasks t, unnest(t.member_ids) as ref
                      where not exists (select 1 from public.members m where m.id = ref)), 'no task names someone who has left';
end $$;

-- No Work tab: Uma (now the primary holder) gives Pia no work times, so Pia
-- can't add a job; with her own work times back, she can.
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
update public.members set can_work_times = 'none' where name = 'Pia';
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
do $$ begin
  begin
    insert into public.jobs (household_id, member_id, name)
    select household_id, id, 'Paper round' from public.members where name = 'Pia';
    raise exception 'expected no jobs without work times';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.jobs set name = 'Clinic two' where name = 'Clinic';
    if found then raise exception 'expected no job changes without work times'; end if;
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'e1111111-1111-1111-1111-111111111111', false);
update public.members set can_work_times = 'own' where name = 'Pia';
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
insert into public.jobs (household_id, member_id, name)
select household_id, id, 'Paper round' from public.members where name = 'Pia';
do $$ begin
  assert (select count(*) from public.jobs where name = 'Paper round') = 1, 'with her own work times, Pia adds a job';
end $$;

-- My Health is private to the person, also from the primary account holder.
select set_config('request.jwt.claim.sub', 'd2222222-2222-2222-2222-222222222222', false);
select id as will from public.members where name = 'Will' \gset
do $$ begin
  begin
    insert into public.workouts (household_id, member_id, title, starts_at, ends_at)
    select household_id, id, 'Too soon', now(), now() + interval '30 minutes' from public.members where name = 'Will';
    raise exception 'expected nothing to save before My Health is on';
  exception when foreign_key_violation then null;
  end;
end $$;
insert into public.health_settings (member_id, household_id, mute_while_asleep) values (:'will', :'ht', true);
insert into public.workouts (household_id, member_id, title, starts_at, ends_at)
  values (:'ht', :'will', 'Run', now(), now() + interval '30 minutes');
insert into public.energy_checks (household_id, member_id, on_date, level) values (:'ht', :'will', '2026-12-24', 'low');
insert into public.habit_checks (household_id, member_id, on_date, habit) values (:'ht', :'will', '2026-12-24', 'water');
select public.set_quiet_windows(:'will', jsonb_build_array(
  jsonb_build_object('starts_at', now() - interval '1 hour', 'ends_at', now() + interval '7 hours')));
select public.set_quiet_windows(:'will', jsonb_build_array(
  jsonb_build_object('starts_at', now() - interval '2 hours', 'ends_at', now() + interval '6 hours')));
do $$ begin
  assert (select count(*) from public.quiet_windows) = 1, 'new quiet times replace the old ones';
end $$;

select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
select set_config('test.will', :'will', false);
do $$ begin
  assert (select count(*) from public.health_settings) = 0, 'the primary holder sees no health settings';
  assert (select count(*) from public.workouts) = 0, 'the primary holder sees no workouts';
  assert (select count(*) from public.energy_checks) = 0, 'the primary holder sees no energy checks';
  assert (select count(*) from public.habit_checks) = 0, 'the primary holder sees no habits';
  assert (select count(*) from public.quiet_windows) = 0, 'the primary holder sees no sleep times';
  delete from public.workouts;
  perform public.set_quiet_windows(current_setting('test.will')::uuid, '[]');
  begin
    insert into public.energy_checks (household_id, member_id, on_date, level)
    select household_id, id, '2026-12-25', 'high' from public.members where name = 'Will';
    raise exception 'expected the primary holder to be blocked from writing someone''s health';
  exception when insufficient_privilege then null;
  end;
  begin
    perform private.is_quiet_now(current_setting('test.will')::uuid);
    raise exception 'expected nobody to be able to ask when someone sleeps';
  exception when insufficient_privilege then null;
  end;
end $$;

-- A task given during someone's sleep still leaves its notice.
insert into public.tasks (household_id, title, member_ids) values (:'ht', 'While Will sleeps', array[:'will'::uuid]);
select set_config('request.jwt.claim.sub', 'd2222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert exists (select 1 from public.notifications where body = 'While Will sleeps'), 'the notice waits on Today';
  assert (select count(*) from public.workouts) = 1 and (select count(*) from public.quiet_windows) = 1, 'nobody else changed Will''s health';
end $$;

-- Turning it off deletes everything in it.
delete from public.health_settings;
do $$ begin
  assert (select count(*) from public.workouts) + (select count(*) from public.energy_checks)
       + (select count(*) from public.habit_checks) + (select count(*) from public.quiet_windows) = 0, 'all health data goes';
end $$;

-- Family challenges: everyone sees them, editors on Pro start them.
select set_config('request.jwt.claim.sub', 'd1111111-1111-1111-1111-111111111111', false);
select id as hol from public.members where user_id = auth.uid() and household_id = :'ht' \gset
select set_config('test.hol', :'hol', false), set_config('test.ht', :'ht', false);
reset role;
update public.app_settings set free_access_until = now() - interval '1 day';
set role authenticated;
do $$ begin
  begin
    insert into public.challenges (household_id, title, goal_minutes, starts_on, ends_on, created_by)
    values (current_setting('test.ht')::uuid, 'Free try', 100, current_date - 2, current_date + 4, current_setting('test.hol')::uuid);
    raise exception 'expected starting a challenge to need Pro';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
update public.app_settings set free_access_until = now() + interval '1 day';
set role authenticated;
insert into public.challenges (household_id, title, goal_minutes, starts_on, ends_on, created_by)
  values (:'ht', 'Move together', 100, current_date - 2, current_date + 4, :'hol') returning id as ch \gset
select set_config('test.ch', :'ch', false);
insert into public.challenge_minutes (challenge_id, household_id, member_id, on_date, minutes, added_by)
  values (:'ch', :'ht', :'will', current_date, 20, :'hol');
do $$ begin
  begin
    insert into public.challenge_minutes (challenge_id, household_id, member_id, on_date, minutes, added_by)
    values (current_setting('test.ch')::uuid, current_setting('test.ht')::uuid, current_setting('test.hol')::uuid, current_date - 3, 20, current_setting('test.hol')::uuid);
    raise exception 'expected no minutes before the challenge starts';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_auto_minutes(current_setting('test.ch')::uuid, current_setting('test.will')::uuid, current_date, 30);
    raise exception 'expected no phone minutes for someone else';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Will can only see activities, so he adds his own minutes and nobody else's.
update public.members set can_schedules = 'view' where id = :'will';
select set_config('request.jwt.claim.sub', 'd2222222-2222-2222-2222-222222222222', false);
do $$
declare
  ch uuid := current_setting('test.ch'); ht uuid := current_setting('test.ht');
  will uuid := current_setting('test.will'); hol uuid := current_setting('test.hol');
begin
  assert (select count(*) from public.challenges where id = ch) = 1, 'everyone sees the challenge';
  insert into public.challenge_minutes (challenge_id, household_id, member_id, on_date, minutes, added_by) values (ch, ht, will, current_date, 15, will);
  begin
    insert into public.challenge_minutes (challenge_id, household_id, member_id, on_date, minutes, added_by) values (ch, ht, hol, current_date, 15, will);
    raise exception 'expected Will to add only his own minutes';
  exception when insufficient_privilege then null;
  end;
  begin
    perform public.set_auto_minutes(ch, will, current_date, 30);
    raise exception 'expected phone minutes to need My Health';
  exception when insufficient_privilege then null;
  end;
  update public.challenges set goal_minutes = 10 where id = ch;
  delete from public.challenges where id = ch;
  assert (select goal_minutes from public.challenges where id = ch) = 100, 'only editors change a challenge';

  insert into public.health_settings (member_id, household_id) values (will, ht);
  perform public.set_auto_minutes(ch, will, current_date, 30);
  perform public.set_auto_minutes(ch, will, current_date, 40);
  assert (select array_agg(minutes) from public.challenge_minutes where source = 'auto') = array[40], 'one phone total a day';
  delete from public.health_settings;
  assert (select count(*) from public.challenge_minutes where source = 'auto') = 0, 'phone minutes go with the health data';
  assert (select sum(minutes) from public.challenge_minutes) = 35, 'typed minutes stay';
end $$;

-- Another household sees nothing.
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert (select count(*) from public.challenges where household_id = current_setting('test.ht')::uuid)
       + (select count(*) from public.challenge_minutes where household_id = current_setting('test.ht')::uuid) = 0, 'challenges stay in the household';
end $$;

reset role;

-- Security review (24 Dec 2026), in a household of their own. Pat is the
-- primary holder, Mal has full access and is removed, Tee is a teen.
reset role;
update public.app_settings set free_access_until = now() + interval '1 day';
insert into auth.users (id, email) values
  ('f1111111-1111-1111-1111-111111111111', 'pat@example.com'),
  ('f2222222-2222-2222-2222-222222222222', 'mal@example.com'),
  ('f3333333-3333-3333-3333-333333333333', 'tee@example.com'),
  ('f4444444-4444-4444-4444-444444444444', 'zed@example.com');
set role authenticated;
select set_config('request.jwt.claim.sub', 'f1111111-1111-1111-1111-111111111111', false);
select public.create_household('Secure home', 'Pat') as hs \gset
select set_config('test.hs', :'hs', false);

-- The app can't choose an invite's code or how long it lasts, or edit it later.
insert into public.household_invites (household_id, code, access, expires_at)
values (:'hs', 'A', 'full', '2099-01-01') returning code as fullcode \gset
do $$ begin
  assert (select code ~ '^[A-HJ-NP-Z2-9]{8}$' and expires_at <= now() + interval '7 days'
            from public.household_invites where household_id = current_setting('test.hs')::uuid),
    'the server picks the code and the 7 days';
  begin
    update public.household_invites set expires_at = '2099-01-01';
    raise exception 'expected invites not to be editable';
  exception when insufficient_privilege then null;
  end;
end $$;

select set_config('request.jwt.claim.sub', 'f2222222-2222-2222-2222-222222222222', false);
select public.join_household(:'fullcode', 'Mal');
select id as mal from public.members where name = 'Mal' \gset
insert into public.jobs (household_id, member_id, name) values (:'hs', :'mal', 'Private job') returning id as maljob \gset
insert into public.work_entries (household_id, member_id, job_id, starts_at, ends_at)
values (:'hs', :'mal', :'maljob', now(), now() + interval '1 hour');
insert into public.household_invites (household_id, access) values (:'hs', 'family') returning code as backdoor \gset
select set_config('test.backdoor', :'backdoor', false);

-- Pat can't wipe Mal's private jobs, but can remove Mal.
select set_config('request.jwt.claim.sub', 'f1111111-1111-1111-1111-111111111111', false);
do $$ declare n int; begin
  assert (select count(*) from public.household_busy_blocks(current_setting('test.hs')::uuid, now() - interval '1 day', now() + interval '1 day')) = 1,
    'Pat sees when Mal works';
  delete from public.members where name = 'Mal'; get diagnostics n = row_count;
  assert n = 0, 'nobody else deletes a person who signs in';
end $$;
update public.members set archived_at = now() where name = 'Mal';
do $$ begin
  assert (select count(*) from public.household_busy_blocks(current_setting('test.hs')::uuid, now() - interval '1 day', now() + interval '1 day')) = 0,
    'a removed person''s work times leave the timeline';
end $$;

-- Mal can't come back with the invite made before being removed, or edit their old details.
select set_config('request.jwt.claim.sub', 'f2222222-2222-2222-2222-222222222222', false);
do $$ declare n int; begin
  assert public.join_household(current_setting('test.backdoor'), 'Mal again') is null, 'an invite ends when its maker is removed';
  update public.members set name = 'Rude'; get diagnostics n = row_count;
  assert n = 0, 'a removed person changes nothing';
  assert (select count(*) from public.events) + (select count(*) from public.jobs) = 0, 'a removed person sees nothing';
end $$;

-- Wrong codes are counted, and stop at 10 a day even with a right one.
select set_config('request.jwt.claim.sub', 'f1111111-1111-1111-1111-111111111111', false);
insert into public.household_invites (household_id) values (:'hs') returning code as goodcode \gset
select set_config('test.goodcode', :'goodcode', false);
select set_config('request.jwt.claim.sub', 'f4444444-4444-4444-4444-444444444444', false);
do $$ begin
  for i in 1..10 loop
    assert public.join_household('WRONG' || i, 'Zed') is null, 'a wrong code gives nothing';
  end loop;
  begin
    perform public.join_household(current_setting('test.goodcode'), 'Zed');
    raise exception 'expected an 11th try to be refused';
  exception when program_limit_exceeded then null;
  end;
end $$;

-- A teen's place is taken once; a second invite for it says so.
select set_config('request.jwt.claim.sub', 'f1111111-1111-1111-1111-111111111111', false);
insert into public.members (household_id, name, kind) values (:'hs', 'Tee', 'teen') returning id as tee \gset
insert into public.household_invites (household_id, kind, member_id, access) values (:'hs', 'teen', :'tee', 'own') returning code as tee1 \gset
insert into public.household_invites (household_id, kind, member_id, access) values (:'hs', 'teen', :'tee', 'own') returning code as tee2 \gset
select set_config('test.tee2', :'tee2', false);
select set_config('request.jwt.claim.sub', 'f3333333-3333-3333-3333-333333333333', false);
select public.join_household(:'tee1', 'Tee');
select set_config('request.jwt.claim.sub', 'f2222222-2222-2222-2222-222222222222', false);
do $$ begin
  begin
    perform public.join_household(current_setting('test.tee2'), 'Mal');
    raise exception 'expected a taken place to be refused';
  exception when no_data_found then null;
  end;
end $$;

-- The teen, with Own items, sees only their own row and no invites, and can't give themselves more.
select set_config('request.jwt.claim.sub', 'f3333333-3333-3333-3333-333333333333', false);
do $$ begin
  assert (select count(*) from public.members) = 1, 'Tee sees only their own row';
  assert (select count(*) from public.household_invites) = 0, 'Tee sees no invites';
  begin
    update public.members set can_people = 'edit';
    raise exception 'expected Tee not to raise their own access';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.household_invites (household_id, access) values (current_setting('test.hs')::uuid, 'own');
    raise exception 'expected Tee not to invite anyone';
  exception when insufficient_privilege then null;
  end;
end $$;

-- Changing someone's permissions ends the invites they made; a handover ends the old holder's full invites.
select set_config('request.jwt.claim.sub', 'f1111111-1111-1111-1111-111111111111', false);
insert into public.household_invites (household_id, access) values (:'hs', 'full') returning code as mal2 \gset
select set_config('request.jwt.claim.sub', 'f2222222-2222-2222-2222-222222222222', false);
select public.join_household(:'mal2', 'Mal');
insert into public.household_invites (household_id, access) values (:'hs', 'family');
select set_config('request.jwt.claim.sub', 'f1111111-1111-1111-1111-111111111111', false);
update public.members set can_calendar = 'view' where name = 'Mal';
reset role;
do $$ begin
  assert not exists (select 1 from public.household_invites
                      where created_by = 'f2222222-2222-2222-2222-222222222222' and accepted_at is null),
    'changed permissions end the invites that person made';
end $$;
set role authenticated;
insert into public.household_invites (household_id, access) values (:'hs', 'full');
select public.transfer_primary(:'mal');
reset role;
do $$ begin
  assert not exists (select 1 from public.household_invites
                      where household_id = current_setting('test.hs')::uuid and access = 'full' and accepted_at is null),
    'a handover ends unused full invites';
end $$;

-- Nothing can be put in, or tied to, someone else's household.
set role authenticated;
select set_config('request.jwt.claim.sub', 'f4444444-4444-4444-4444-444444444444', false);
select public.create_household('Zed home', 'Zed') as hz \gset
select set_config('test.hz', :'hz', false);
reset role;
select set_config('test.hslist', (select id::text from public.shopping_lists where household_id = :'hs'), false);
update public.app_settings set free_access_until = now() - interval '1 day';
set role authenticated;
do $$ begin
  begin
    insert into public.calendar_connections (household_id, member_id, provider, share_with_household)
    select current_setting('test.hs')::uuid, id, 'google', true from public.members where name = 'Zed';
    raise exception 'expected a calendar link to stay in its own household';
  exception when check_violation then null;
  end;
  begin
    insert into public.shopping_items (household_id, list_id, name)
    values (current_setting('test.hz')::uuid, current_setting('test.hslist')::uuid, 'Milk');
    raise exception 'expected a shopping item to stay in its own household';
  exception when check_violation then null;
  end;
end $$;

-- The Free limit of one job holds when archived jobs are brought back.
insert into public.jobs (household_id, member_id, name, archived_at)
select household_id, id, unnest(array['Old one', 'Old two']), now() from public.members where name = 'Zed';
update public.jobs set archived_at = null where name = 'Old one';
do $$ begin
  begin
    update public.jobs set archived_at = null where name = 'Old two';
    raise exception 'expected bringing back a 2nd job to be blocked on Free';
  exception when check_violation then null;
  end;
end $$;

-- People who join get a colour no one else in the household has.
reset role;
insert into public.members (household_id, name, kind, colour)
  values (:'hz', 'Amber kid', 'kid', '#F59E0B'), (:'hz', 'Teal kid', 'kid', '#0F766E');
insert into auth.users (id, email) values ('f5555555-5555-4555-8555-555555555555', 'yan@example.com');
insert into public.members (household_id, user_id, name, kind)
  values (:'hz', 'f5555555-5555-4555-8555-555555555555', 'Yan', 'adult');
do $$ begin
  assert (select colour from public.members where name = 'Zed') = '#8B5CF6', 'the first person gets the first colour';
  assert (select colour from public.members where name = 'Amber kid') = '#F59E0B', 'a colour picked for a child is kept';
  assert (select colour from public.members where name = 'Teal kid') = '#F97362', 'nobody gets the colour of buttons';
  assert (select colour from public.members where name = 'Yan') = '#0EA5E9', 'someone who joins gets a free colour';
end $$;
begin;
update public.app_settings set free_access_until = now() + interval '1 day'; -- past the plan's limit
insert into public.members (household_id, name, kind, colour)
  select :'hz', 'More ' || n, 'kid', '#0F766E' from generate_series(1, 7) n;
do $$ begin
  assert (select count(distinct colour) from public.members where name like 'More %') = 7
     and (select count(*) from public.members where name like 'More %' and colour = '#8B5CF6') = 1, 'ten people have their own colours, then violet comes again';
end $$;
rollback;

-- ---------------------------------------------------------------------------
-- Leaving a household, and jobs that stay with their owner
-- ---------------------------------------------------------------------------
reset role;
update public.app_settings set free_access_until = now() + interval '1 day';
insert into auth.users (id, email) values
  ('a7100000-0000-4000-8000-000000000001', 'gil@example.com'), ('a7100000-0000-4000-8000-000000000002', 'hana@example.com'),
  ('a7100000-0000-4000-8000-000000000003', 'ivo@example.com');
set role authenticated;

-- Gil has a family household. Hana started her own by mistake and logged work and health there.
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', false);
select public.create_household('Family', 'Gil') as hf \gset
select set_config('test.hf', :'hf', false);
insert into public.household_invites (household_id, access) values (:'hf', 'own') returning code as hanacode \gset
select set_config('test.hanacode', :'hanacode', false);
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000002', false);
select public.create_household('Oops', 'Hana') as ho \gset
select id as hana1 from public.members where household_id = :'ho' \gset
insert into public.members (household_id, name, kind) values (:'ho', 'Fluffy', 'pet');
insert into public.jobs (household_id, member_id, name, base_rate) values (:'ho', :'hana1', 'Library', 30) returning id as lib \gset
insert into public.rate_rules (job_id, kind, multiplier) values (:'lib', 'sunday', 2);
insert into public.work_entries (household_id, member_id, job_id, starts_at, ends_at)
values (:'ho', :'hana1', :'lib', '2026-12-20 09:00+11', '2026-12-20 12:00+11');
insert into public.health_settings (member_id, household_id, bedtime) values (:'hana1', :'ho', '21:15');
insert into public.workouts (member_id, household_id, title, starts_at, ends_at)
values (:'hana1', :'ho', 'Walk', '2026-12-20 07:00+11', '2026-12-20 07:30+11');
insert into public.energy_checks (member_id, household_id, on_date, level) values (:'hana1', :'ho', '2026-12-20', 'high');
insert into public.habit_checks (member_id, household_id, on_date, habit) values (:'hana1', :'ho', '2026-12-20', 'water');

-- Nobody leaves a household they aren't in.
do $$ begin
  begin
    perform public.leave_household(current_setting('test.hf')::uuid);
    raise exception 'expected leaving someone else''s household to be refused';
  exception when insufficient_privilege then null;
  end;
end $$;

-- The last adult leaves: the household goes, and only her own things are kept.
select public.leave_household(:'ho');
do $$ begin
  assert (select count(*) from public.members where archived_at is null) = 0, 'Hana is in no household';
  assert (select left_by_choice from public.members) = true, 'the app can tell she left by choice';
  assert (select count(*) from public.account_deletion_preview()) = 0, 'the kept place is not shown as a household';
end $$;
reset role;
do $$ begin
  assert not exists (select 1 from public.members where name = 'Fluffy'), 'the rest of the household is deleted';
  assert (select count(*) from public.work_entries w join public.jobs j on j.id = w.job_id
           where j.name = 'Library' and w.member_id = j.member_id) = 1, 'her work is kept';
end $$;
set role authenticated;

-- She joins the family, and her things come along.
select public.join_household(:'hanacode', 'Hana');
do $$ begin
  assert (select count(*) from public.members) = 1 and (select household_id from public.members) = current_setting('test.hf')::uuid,
    'she is only in the family household, and the empty place is gone';
  assert (select j.household_id = m.household_id from public.jobs j join public.members m on m.id = j.member_id), 'her job came along';
  assert (select w.member_id = m.id from public.work_entries w, public.members m), 'her work log came along';
  assert (select count(*) from public.rate_rules) = 1, 'her pay rates came along';
  assert (select bedtime from public.health_settings) = '21:15', 'My Health came along';
  assert (select count(*) from public.workouts) = 1 and (select count(*) from public.energy_checks) = 1
     and (select count(*) from public.habit_checks) = 1, 'her workouts and checks came along';
end $$;

-- Own only: she sees plans for the whole household, not ones for others, and names of people she shares plans with.
select id as hana from public.members where user_id = 'a7100000-0000-4000-8000-000000000002' \gset
select set_config('test.hana', :'hana', false);
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', false);
select id as gil from public.members where user_id = 'a7100000-0000-4000-8000-000000000001' \gset
insert into public.members (household_id, name, kind) values (:'hf', 'Joy', 'kid') returning id as joy \gset
insert into public.members (household_id, name, kind) values (:'hf', 'Max', 'kid') returning id as max \gset
insert into public.events (household_id, title, starts_at, member_ids) values
  (:'hf', 'Family dinner', now(), '{}'), (:'hf', 'Gil''s dentist', now(), array[:'gil']::uuid[]);
insert into public.activities (household_id, member_id, title, starts_at, helper_member_id) values (:'hf', :'joy', 'Swimming', now(), :'hana');
insert into public.activities (household_id, member_id, title, starts_at) values (:'hf', :'max', 'Chess', now());
select public.save_routine(:'hf', null, :'joy', 'Morning', '{1}',
  jsonb_build_array(jsonb_build_object('title', 'Shoes', 'helper_member_id', :'hana'), jsonb_build_object('title', 'Teeth'))) as morning \gset
select set_config('test.morning', :'morning', false);
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000002', false);
do $$ begin
  assert (select array_agg(title) from public.events) = array['Family dinner'], 'own access sees whole-household events, not other people''s';
  assert (select count(*) from public.routines) = 1 and (select array_agg(title) from public.routine_items) = array['Shoes'],
    'a helper sees the routine with only the step they help with';
  assert (select array_agg(name order by name) from public.people_on_my_plans(current_setting('test.hf')::uuid)) = array['Hana', 'Joy'],
    'she gets the names on her own plans, not Max or Gil';
  assert (select count(*) from public.members) = 1, 'and still not their details';
end $$;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000003', false);
do $$ begin
  assert (select count(*) from public.people_on_my_plans(current_setting('test.hf')::uuid)) = 0, 'a stranger gets no names';
end $$;

-- A place and an emoji are kept, up to their longest, and the emoji comes with the names on someone's plans.
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', false);
insert into public.events (household_id, title, starts_at, place) values (:'hf', 'Zoo trip', now(), 'Taronga Zoo, Mosman');
update public.members set emoji = '🦊' where id = :'joy';
do $$ begin
  assert (select place from public.events where title = 'Zoo trip') = 'Taronga Zoo, Mosman', 'an event keeps its place';
  begin
    update public.events set place = repeat('a', 201) where title = 'Zoo trip';
    raise exception 'expected a very long place to be refused';
  exception when check_violation then null;
  end;
  begin
    update public.members set emoji = repeat('a', 17) where name = 'Joy';
    raise exception 'expected a long emoji to be refused';
  exception when check_violation then null;
  end;
end $$;
delete from public.events where title = 'Zoo trip';
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000002', false);
do $$ begin
  assert (select emoji from public.people_on_my_plans(current_setting('test.hf')::uuid) where name = 'Joy') = '🦊', 'the emoji comes with the name';
end $$;

-- Saving a routine keeps the ticks of the steps that stay, and never saves over someone else's change.
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', false);
insert into public.routine_checks (household_id, routine_item_id, on_date, done_by)
select household_id, id, '2026-12-24', :'gil' from public.routine_items where routine_id = :'morning';
do $$
declare
  rid uuid := current_setting('test.morning')::uuid;
  hid uuid := current_setting('test.hf')::uuid;
  joy uuid := (select id from public.members where name = 'Joy');
  shoes uuid := (select id from public.routine_items where title = 'Shoes');
  seen timestamptz := (select updated_at from public.routines where id = rid);
  steps jsonb := jsonb_build_array(jsonb_build_object('title', 'Hat'), jsonb_build_object('id', shoes, 'title', 'Shoes on', 'at_time', '07:30'));
begin
  assert public.save_routine(hid, rid, joy, 'Morning', '{1}', steps, seen - interval '1 second') is null, 'an older copy is not saved';
  assert (select count(*) from public.routine_items where title = 'Teeth') = 1, 'and changes nothing';
  assert public.save_routine(hid, rid, joy, 'Morning', '{1}', steps, seen) = rid, 'the current copy is saved';
  assert (select array_agg(title order by sort_order) from public.routine_items where routine_id = rid) = array['Hat', 'Shoes on'], 'with its steps in order';
  assert (select array_agg(routine_item_id) from public.routine_checks) = array[shoes], 'the step that stayed is still ticked';
end $$;

-- Hana is removed and later Gil, now the last adult, leaves: her work is still kept, and so is his.
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', false);
insert into public.jobs (household_id, member_id, name) values (:'hf', :'gil', 'Bakery');
update public.members set archived_at = now() where id = :'hana';
select public.leave_household(:'hf');
reset role;
do $$ begin
  assert (select count(*) from public.jobs where name in ('Bakery', 'Library')) = 2, 'both jobs outlive the household';
  assert not exists (select 1 from public.households where id = current_setting('test.hf')::uuid), 'which is gone';
  assert (select m.user_id from public.jobs j join public.members m on m.id = j.member_id where j.name = 'Library')
         = 'a7100000-0000-4000-8000-000000000002', 'and still belong to their owners';
end $$;
set role authenticated;
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000002', false);
do $$ begin
  assert (select left_by_choice from public.members) = false, 'someone who was removed is still told so';
end $$;

-- With another adult there, the household stays: the leaver's role passes on, and coming back works.
select public.create_household('Second try', 'Hana') as hs2 \gset
insert into public.household_invites (household_id, access) values (:'hs2', 'family') returning code as ivocode \gset
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000003', false);
select public.join_household(:'ivocode', 'Ivo');
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000002', false);
select public.leave_household(:'hs2');
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000003', false);
do $$ begin
  assert (select primary_user_id from public.households) = 'a7100000-0000-4000-8000-000000000003', 'Ivo takes over';
  assert (select can_people from public.members where name = 'Ivo') = 'edit', 'with full access';
end $$;
-- Ivo manages people now, but can't bring Hana back without her accepting an invite.
do $$ begin
  begin
    update public.members set archived_at = null where name = 'Hana';
    raise exception 'expected bringing back someone who left to be refused';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.members set left_by_choice = false where name = 'Hana';
    raise exception 'expected changing whether someone left to be refused';
  exception when insufficient_privilege then null;
  end;
end $$;
insert into public.household_invites (household_id, access) values (:'hs2', 'family') returning code as backcode \gset
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000002', false);
select public.join_household(:'backcode', 'Hana');
do $$ begin
  assert (select not left_by_choice and archived_at is null from public.members where name = 'Hana'), 'coming back clears that she left';
  assert (select name from public.jobs) = 'Library', 'and her job is there again';
end $$;

-- Deleting an account still deletes everything of the person's, kept places included.
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000001', false);
select public.delete_my_account();
select set_config('request.jwt.claim.sub', 'a7100000-0000-4000-8000-000000000002', false);
select public.delete_my_account();
reset role;
do $$ begin
  assert not exists (select 1 from public.members where user_id in ('a7100000-0000-4000-8000-000000000001', 'a7100000-0000-4000-8000-000000000002')),
    'no places are left behind';
  assert not exists (select 1 from public.jobs where name in ('Bakery', 'Library')), 'and no jobs';
  assert not exists (select 1 from public.households where name = 'Family'), 'and no empty households';
end $$;

-- Regular shifts, days off and holidays. Rosa has a job; Theo sees when she works, Una sees only her own.
update public.app_settings set free_access_until = now() + interval '1 day';
set role authenticated;
select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000001', false);
select public.create_household('Roster', 'Rosa', 'Australia/Sydney', 'NSW', 'AU') as hr \gset
insert into public.household_invites (household_id, access) values (:'hr', 'full') returning code as theocode \gset
insert into public.household_invites (household_id, access) values (:'hr', 'family') returning code as unacode \gset
select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000002', false);
select public.join_household(:'theocode', 'Theo');
select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000003', false);
select public.join_household(:'unacode', 'Una');
reset role;
update public.members set can_work_times = 'own', can_calendar = 'own' where name = 'Una' and household_id = :'hr';
select id as rosa from public.members where name = 'Rosa' and household_id = :'hr' \gset
select set_config('test.hr', :'hr', false), set_config('test.rosa', :'rosa', false);
-- A Monday at least a week away, and everything counted from it.
create table public.t_days as select (date_trunc('week', now() at time zone 'Australia/Sydney')::date + 14) as mon;
grant select on public.t_days to authenticated;
set role authenticated;
select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000001', false);
insert into public.jobs (household_id, member_id, name, base_rate) values (:'hr', :'rosa', 'Clinic', 40) returning id as clinic \gset
-- One shift is logged already for the first Monday, so it isn't added twice.
insert into public.work_entries (household_id, member_id, job_id, starts_at, ends_at)
select :'hr', :'rosa', :'clinic', (mon + time '08:00') at time zone 'Australia/Sydney', (mon + time '12:00') at time zone 'Australia/Sydney' from public.t_days;
insert into public.regular_shifts (household_id, member_id, job_id, days_of_week, starts_on, start_time, end_time, break_minutes)
select :'hr', :'rosa', :'clinic', '{1,2,3,4,5}', mon, '09:00', '17:00', 30 from public.t_days returning id as reg \gset
select set_config('test.reg', :'reg', false);
do $$
declare
  reg uuid := current_setting('test.reg')::uuid;
  mon date := (select t.mon from public.t_days t);
  gone uuid;
begin
  assert (select count(*) from public.work_entries where regular_on between mon and mon + 6) = 4, 'the week fills in, without the Monday already logged';
  assert (select count(*) from public.work_entries where regular_shift_id = reg) > 230, 'for about a year';
  assert not exists (select 1 from public.work_entries where regular_shift_id = reg
                      and (starts_at at time zone 'Australia/Sydney')::time <> '09:00'), 'at the same clock time across daylight saving';

  -- One changed and one deleted, for that day only.
  update public.work_entries set ends_at = ends_at + interval '1 hour' where regular_on = mon + 1;
  delete from public.work_entries where regular_on = mon + 2;
  assert (select edited from public.work_entries where regular_on = mon + 1), 'a changed shift is marked';
  assert not exists (select 1 from public.work_entries where regular_on = mon + 3 and edited), 'the others are not';

  -- New hours for all of them leave both alone.
  update public.regular_shifts set start_time = '10:00', days_of_week = '{1,2,3,4}' where id = reg;
  assert (select (starts_at at time zone 'Australia/Sydney')::time from public.work_entries where regular_on = mon + 3) = '10:00', 'new hours';
  assert (select (starts_at at time zone 'Australia/Sydney')::time from public.work_entries where regular_on = mon + 1) = '09:00', 'the changed shift stays';
  assert not exists (select 1 from public.work_entries where regular_on in (mon + 2, mon + 4)), 'the deleted day and the dropped Friday are gone';
  assert public.top_up_shifts() = 0, 'nothing to top up';
end $$;

-- Every second week.
update public.regular_shifts set every_weeks = 2 where id = :'reg';
do $$ declare mon date := (select t.mon from public.t_days t); begin
  assert (select count(*) from public.work_entries where regular_on between mon + 7 and mon + 13) = 0, 'a week off';
  assert (select count(*) from public.work_entries where regular_on between mon + 14 and mon + 20) = 4, 'then on again';
end $$;
update public.regular_shifts set every_weeks = 1 where id = :'reg';

-- A rotating roster in place of the week: two days, two nights and four off.
update public.regular_shifts set roster = 'DDNNOOOO', start_time = '07:00', end_time = '19:00', night_start = '19:00', night_end = '07:00' where id = :'reg';
do $$
declare
  reg uuid := current_setting('test.reg')::uuid;
  mon date := (select t.mon from public.t_days t);
begin
  -- Day 2 was changed by hand and day 3 deleted, so look at the second and third rounds.
  assert (select array_agg(regular_on - mon order by regular_on) from public.work_entries
           where regular_shift_id = reg and regular_on between mon + 8 and mon + 23) = '{8,9,10,11,16,17,18,19}', 'the pattern repeats every eight days';
  assert (select (starts_at at time zone 'Australia/Sydney')::time from public.work_entries where regular_on = mon + 9) = '07:00', 'a day shift';
  assert (select (starts_at at time zone 'Australia/Sydney')::time = '19:00' and ends_at - starts_at = interval '12 hours'
            from public.work_entries where regular_on = mon + 10), 'a night shift, into the next day';
  -- The same place in the pattern months later, after daylight saving changes.
  assert not exists (select 1 from public.work_entries where regular_shift_id = reg and not edited and (regular_on - mon) % 8 > 3), 'never on a day off';
  assert public.top_up_shifts() = 0, 'nothing to top up';

  begin
    update public.regular_shifts set roster = 'OOOO' where id = reg;
    raise exception 'expected a roster without shifts to be refused';
  exception when check_violation then null; end;
  begin
    update public.regular_shifts set roster = 'DDXX' where id = reg;
    raise exception 'expected unknown letters to be refused';
  exception when check_violation then null; end;
  begin
    update public.regular_shifts set roster = 'AAOO' where id = reg;
    raise exception 'expected afternoons without times to be refused';
  exception when check_violation then null; end;
end $$;
update public.regular_shifts set roster = null, start_time = '10:00', end_time = '17:00', night_start = null, night_end = null where id = :'reg';
do $$ declare mon date := (select t.mon from public.t_days t); begin
  assert (select count(*) from public.work_entries where regular_on between mon + 7 and mon + 13) = 4, 'back to the same days each week';
end $$;

-- A holiday takes its shifts out, for the family too. It comes back when the holiday goes.
insert into public.time_off (household_id, member_id, kind, title, starts_on, ends_on, paid)
select :'hr', :'rosa', 'holiday', 'Bali', mon + 7, mon + 13, true from public.t_days returning id as bali \gset
select set_config('test.bali', :'bali', false);
do $$
declare
  hid uuid := current_setting('test.hr')::uuid;
  bali uuid := current_setting('test.bali')::uuid;
  mon date := (select t.mon from public.t_days t);
begin
  assert (select count(*) from public.work_entries where off = 'paid' and time_off_id = bali) = 4, 'four shifts are off';
  assert (select count(*) from public.household_busy_blocks(hid, mon + 7, mon + 13)) = 0, 'and not on the timeline';
  begin
    insert into public.time_off (household_id, member_id, starts_on, ends_on) values (hid, current_setting('test.rosa')::uuid, mon + 13, mon + 15);
    raise exception 'expected days off that overlap to be refused';
  exception when raise_exception then
    assert sqlerrm like 'You already have time off%', sqlerrm;
  end;

  -- Working one of them after all, then moving the holiday two days on.
  update public.work_entries set off = null where regular_on = mon + 8;
  assert (select time_off_id is null and edited from public.work_entries where regular_on = mon + 8), 'a shift put back';
  update public.time_off set starts_on = mon + 9, ends_on = mon + 15, paid = false where id = bali;
  assert (select count(*) from public.work_entries where regular_on between mon + 7 and mon + 8 and off is null) = 2, 'days before the new dates are worked';
  assert (select count(*) from public.work_entries where off = 'unpaid') = 4, 'the new dates are off, unpaid';

  -- Changing the regular hours keeps the days off.
  update public.regular_shifts set start_time = '11:00' where id = current_setting('test.reg')::uuid;
  assert (select count(*) from public.work_entries where off = 'unpaid' and time_off_id = bali) = 4, 'still off after new hours';

  -- An added entry can't claim to be time off; a worked one isn't.
  update public.work_entries set status = 'done' where regular_on = mon + 9;
  assert (select off is null from public.work_entries where regular_on = mon + 9), 'worked means not off';
end $$;

-- The family sees that she is off, not her shifts or whether it's paid.
select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000002', false);
do $$ declare hid uuid := current_setting('test.hr')::uuid; mon date := (select t.mon from public.t_days t); begin
  assert (select title from public.household_time_off(hid, mon + 9, mon + 10)) = 'Bali', 'Theo sees the holiday';
  assert (select count(*) from public.household_time_off(hid, mon + 16, mon + 30)) = 0, 'only while it lasts';
  assert (select count(*) from public.time_off) = 0 and (select count(*) from public.regular_shifts) = 0, 'and none of the details';
  begin
    insert into public.time_off (household_id, member_id, starts_on, ends_on) values (hid, current_setting('test.rosa')::uuid, mon + 40, mon + 41);
    raise exception 'expected Theo not to plan time off for Rosa';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.regular_shifts (household_id, member_id, job_id, days_of_week, starts_on, start_time, end_time)
    select hid, current_setting('test.rosa')::uuid, gen_random_uuid(), '{1}', mon, '09:00', '10:00';
    raise exception 'expected Theo not to add shifts for Rosa';
  exception when insufficient_privilege or check_violation then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000003', false);
do $$ begin
  assert (select count(*) from public.household_time_off(current_setting('test.hr')::uuid, current_date, current_date + 60)) = 0, 'Una sees no one else''s time off';
end $$;
-- Nor can she tell from the refusal: it's the same on a day Rosa is off and on one she isn't.
do $$ declare day date; begin
  foreach day in array (select array[mon + 10, mon + 40] from public.t_days) loop
    begin
      insert into public.time_off (household_id, member_id, starts_on, ends_on)
      values (current_setting('test.hr')::uuid, current_setting('test.rosa')::uuid, day, day);
      raise exception 'expected Una not to plan time off for Rosa';
    exception when insufficient_privilege then null;
    end;
  end loop;
end $$;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin
  assert (select count(*) from public.household_time_off(current_setting('test.hr')::uuid, current_date, current_date + 60)) = 0, 'nor does another household';
end $$;

select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000001', false);
delete from public.time_off where id = :'bali';
do $$ begin
  assert not exists (select 1 from public.work_entries where off is not null), 'shifts come back when a holiday is cancelled';
end $$;

-- Public holidays: off when she says so, also for ones loaded later, and after moving state.
reset role;
insert into public.public_holidays (country, state, on_date, name) select 'ZZ', 'A', mon + 21, 'Zed Day' from public.t_days;
update public.households set country = 'ZZ', state = 'A' where id = :'hr';
set role authenticated;
update public.regular_shifts set public_holidays = 'paid' where id = :'reg';
do $$ declare mon date := (select t.mon from public.t_days t); begin
  assert (select array_agg(regular_on) from public.work_entries where off = 'paid') = array[mon + 21], 'off on the public holiday only';
end $$;
reset role;
insert into public.public_holidays (country, state, on_date, name) select 'ZZ', null, mon + 28, 'Later Day' from public.t_days;
do $$ declare mon date := (select t.mon from public.t_days t); begin
  assert (select array_agg(regular_on order by regular_on) from public.work_entries where off = 'paid') = array[mon + 21, mon + 28], 'a holiday loaded later counts';
end $$;
update public.households set state = 'B' where id = :'hr';
do $$ declare mon date := (select t.mon from public.t_days t); begin
  assert (select array_agg(regular_on) from public.work_entries where off = 'paid') = array[mon + 28], 'another state has other holidays';
end $$;

-- Topping up: anyone in the household who opens the app keeps the year full, with the links intact.
delete from public.work_entries where regular_on > (select mon + 60 from public.t_days);
update public.regular_shifts set filled_to = (select mon + 60 from public.t_days), skipped = '{}' where id = :'reg';
set role authenticated;
select set_config('request.jwt.claim.sub', '22222222-2222-2222-2222-222222222222', false);
do $$ begin assert public.top_up_shifts() = 0, 'not for other households'; end $$;
select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000002', false);
do $$ begin assert public.top_up_shifts() > 100, 'Theo tops up'; end $$;
select set_config('request.jwt.claim.sub', 'a8100000-0000-4000-8000-000000000001', false);
do $$ declare mon date := (select t.mon from public.t_days t); begin
  assert (select count(*) from public.work_entries where regular_on > mon + 60) > 100, 'as regular shifts';
end $$;

-- An archived job stops; so does deleting regular shifts, which keeps what was worked.
update public.jobs set archived_at = now() where id = :'clinic';
do $$ begin
  assert not exists (select 1 from public.work_entries where regular_shift_id is not null and status = 'planned' and starts_at > now() + interval '1 day'),
    'no shifts after archiving';
  assert not exists (select 1 from public.regular_shifts), 'one that had not started yet goes';
  assert (select count(*) from public.work_entries where status = 'done') = 1, 'worked ones stay';
end $$;
insert into public.jobs (household_id, member_id, name) values (:'hr', :'rosa', 'Lab') returning id as lab \gset
insert into public.regular_shifts (household_id, member_id, job_id, days_of_week, starts_on, start_time, end_time)
values (:'hr', :'rosa', :'lab', '{0,1,2,3,4,5,6}', current_date - 10, '22:00', '06:00');
do $$ begin
  assert (select count(*) from public.work_entries w join public.jobs j on j.id = w.job_id where j.name = 'Lab' and w.starts_at < now()) between 8 and 11, 'a start in the past fills in too';
  assert not exists (select 1 from public.work_entries w join public.jobs j on j.id = w.job_id
                      where j.name = 'Lab' and w.ends_at - w.starts_at not between interval '7 hours' and interval '9 hours'), 'nights end the next day';
end $$;
-- Moving the first day later, with new hours, takes only coming shifts away. Past ones are logged work.
select count(*) as past from public.work_entries w where w.job_id = :'lab' and w.starts_at < now() \gset
select set_config('test.past', :'past', false);
update public.regular_shifts set starts_on = current_date + 20, start_time = '21:00' where job_id = :'lab';
do $$ begin
  assert (select count(*) from public.work_entries w join public.jobs j on j.id = w.job_id where j.name = 'Lab' and w.starts_at < now())
       = current_setting('test.past')::integer, 'past shifts stay when the first day moves later';
  assert not exists (select 1 from public.work_entries w join public.jobs j on j.id = w.job_id
                      where j.name = 'Lab' and w.starts_at > now() and w.regular_on < current_date + 20), 'none are left before the new first day';
  assert exists (select 1 from public.work_entries w join public.jobs j on j.id = w.job_id
                  where j.name = 'Lab' and w.regular_on = current_date + 20), 'and they start again on it';
end $$;
delete from public.regular_shifts;
do $$ begin
  assert (select count(*) from public.work_entries w join public.jobs j on j.id = w.job_id where j.name = 'Lab') between 8 and 11, 'only past shifts stay';
end $$;

-- It all moves with her to another household, and goes with her account.
insert into public.regular_shifts (household_id, member_id, job_id, days_of_week, starts_on, start_time, end_time)
values (:'hr', :'rosa', :'lab', '{1}', current_date, '09:00', '12:00');
insert into public.time_off (household_id, member_id, starts_on, ends_on) values (:'hr', :'rosa', current_date + 20, current_date + 30);
select public.leave_household(:'hr');
select public.create_household('Rosa''s', 'Rosa') as hr2 \gset
select set_config('test.hr2', :'hr2', false);
do $$ begin
  assert (select household_id from public.regular_shifts) = current_setting('test.hr2')::uuid, 'regular shifts come along';
  assert (select household_id from public.time_off) = current_setting('test.hr2')::uuid, 'and time off';
  assert exists (select 1 from public.work_entries where off = 'unpaid' and household_id = current_setting('test.hr2')::uuid), 'and the shifts';
end $$;
select public.delete_my_account();
reset role;
do $$ begin
  assert not exists (select 1 from public.regular_shifts) and not exists (select 1 from public.time_off), 'nothing is left after deleting the account';
end $$;
drop table public.t_days;
update public.app_settings set free_access_until = now() - interval '1 day';

-- Plans no phone can read are refused, also straight from the API, and an unknown time zone doesn't stop shifts.
set role authenticated;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);
do $$
declare
  hid uuid := (select id from public.households limit 1);
  before text;
  bad text;
begin
  foreach bad in array array['FREQ=MONTHLY;INTERVAL=99999999', 'FREQ=DAILY;INTERVAL=1E999', 'FREQ=DAILY;INTERVAL=0', 'nonsense'] loop
    begin
      insert into public.events (household_id, title, starts_at, repeat_rule) values (hid, 'Bad', now(), bad);
      raise exception 'expected the repeat % to be refused', bad;
    exception when check_violation then null;
    end;
  end loop;
  begin
    insert into public.events (household_id, title, starts_at) values (hid, 'Bad', 'infinity');
    raise exception 'expected an endless date to be refused';
  exception when check_violation then null;
  end;
  insert into public.events (household_id, title, starts_at, repeat_rule)
  values (hid, 'Fine', now(), 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,TH;UNTIL=20270630;COUNT=9');
  select time_zone into before from public.households where id = hid;
  update public.households set time_zone = 'Nope/Nowhere' where id = hid;
  assert (select time_zone from public.households where id = hid) = before, 'an unknown time zone is ignored';
  update public.households set time_zone = 'Asia/Kathmandu' where id = hid;
  assert (select time_zone from public.households where id = hid) = 'Asia/Kathmandu', 'a known one is kept';
  insert into public.shopping_items (household_id, list_id, name, added_by)
  select hid, l.id, 'Signed', '99999999-9999-9999-9999-999999999999' from public.shopping_lists l where l.household_id = hid limit 1;
  assert not exists (select 1 from public.shopping_items where name = 'Signed' and added_by is distinct from private.my_member_id(hid)),
    'an item carries the name of the person who added it';
end $$;

-- What the household often buys is counted from ticks, and nobody writes it directly.
do $$
declare
  hid uuid := (select id from public.households limit 1);
  item uuid;
begin
  insert into public.shopping_items (household_id, list_id, name)
  select hid, l.id, ' Oat Milk' from public.shopping_lists l where l.household_id = hid limit 1 returning id into item;
  assert not exists (select 1 from public.usual_items where item_key = 'oat milk'), 'adding isn''t buying';
  update public.shopping_items set checked_at = now() where id = item;
  update public.shopping_items set checked_at = now(), quantity = '2' where id = item;
  assert (select times from public.usual_items where item_key = 'oat milk') = 1, 'one tick counts once';
  update public.shopping_items set checked_at = null where id = item;
  assert not exists (select 1 from public.usual_items where item_key = 'oat milk'), 'a tick taken back doesn''t count';
  update public.shopping_items set checked_at = now() where id = item;
  delete from public.shopping_items where id = item;
  insert into public.shopping_items (household_id, list_id, name)
  select hid, l.id, 'oat milk' from public.shopping_lists l where l.household_id = hid limit 1 returning id into item;
  update public.shopping_items set checked_at = now() where id = item;
  assert (select name || times from public.usual_items where item_key = 'oat milk') = 'oat milk2', 'it counts on after the list is cleared';
  delete from public.shopping_items where id = item;
  begin
    update public.usual_items set times = 50;
    raise exception 'expected the counts to be read only';
  exception when insufficient_privilege then null;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'c1111111-1111-1111-1111-111111111111', false);
do $$ begin
  assert not exists (select 1 from public.usual_items where item_key = 'oat milk'), 'other households don''t see it';
end $$;
select set_config('request.jwt.claim.sub', '11111111-1111-1111-1111-111111111111', false);

-- Quick picks belong to the household, and only sensible ones are saved.
do $$ declare n int; bad text[]; begin
  update public.shopping_lists set quick_picks = array['Milk', 'Oat milk']; get diagnostics n = row_count;
  assert n = 1, 'editors change their own quick picks only';
  foreach bad slice 1 in array array[['', 'Tea'], [null, 'Tea'], [repeat('a', 601), 'Tea']] loop
    begin
      update public.shopping_lists set quick_picks = bad;
      raise exception 'expected this quick pick to be refused';
    exception when check_violation then null;
    end;
  end loop;
  begin
    update public.shopping_lists set quick_picks = array_fill('Tea'::text, array[16]);
    raise exception 'expected at most 15 quick picks';
  exception when check_violation then null;
  end;
  update public.shopping_lists set quick_picks = '{}';
  update public.shopping_lists set quick_picks = null;
end $$;

-- Every table has row-level security, and signed-out visitors have no rights.
reset role;
do $$ begin
  assert not exists (select 1 from pg_class where relkind = 'r' and not relrowsecurity
                        and relnamespace in ('public'::regnamespace, 'private'::regnamespace)),
    'every table has row-level security on';
  assert not exists (select 1 from information_schema.role_table_grants where grantee = 'anon' and table_schema = 'public'),
    'signed-out visitors have no rights on tables';
  assert not exists (select 1 from pg_proc p where p.pronamespace = 'public'::regnamespace and p.prosecdef
                        and has_function_privilege('anon', p.oid, 'execute')),
    'signed-out visitors can''t run functions that skip row-level security';
end $$;

-- Live sync hears about deleted rows only from tables that keep the whole old row.
do $$ begin
  assert not exists (select 1 from pg_publication_tables t
                       join pg_class c on c.relname = t.tablename and c.relnamespace = 'public'::regnamespace
                      where t.pubname = 'supabase_realtime' and t.schemaname = 'public' and c.relreplident <> 'f'),
    'every live table has replica identity full';
end $$;

-- A password someone set before the email address was proven is cleared when its owner signs in with a code.
insert into auth.users (id, email, encrypted_password) values ('f5555555-5555-5555-5555-555555555555', 'vic@example.com', 'planted');
update auth.users set email_confirmed_at = now() where email = 'vic@example.com';
do $$ begin
  assert (select encrypted_password from auth.users where email = 'vic@example.com') = '', 'a planted password is cleared';
end $$;

-- Free sharing: 4 adults and 2 kids or teens, on Free, without the launch offer.
update public.app_settings set free_access_until = now() - interval '1 day';
insert into auth.users (id, email)
select ('ab000000-0000-0000-0000-00000000000' || n)::uuid, 'share' || n || '@example.com' from generate_series(1, 7) n;
set role authenticated;
select set_config('request.jwt.claim.sub', 'ab000000-0000-0000-0000-000000000001', false);
select public.create_household('Sharing home', 'Ada') as hshare \gset
select set_config('test.hshare', :'hshare', false);
-- More invites go out than there are places, while there is still room.
insert into public.household_invites (household_id) values (:'hshare') returning code as s2 \gset
insert into public.household_invites (household_id) values (:'hshare') returning code as s3 \gset
insert into public.household_invites (household_id) values (:'hshare') returning code as s4 \gset
insert into public.household_invites (household_id) values (:'hshare') returning code as s5 \gset
insert into public.household_invites (household_id, kind) values (:'hshare', 'teen') returning code as s6 \gset
select set_config('test.s5', :'s5', false);
insert into public.members (household_id, name, kind) values (:'hshare', 'Kip', 'kid'), (:'hshare', 'Rex', 'pet');
select set_config('request.jwt.claim.sub', 'ab000000-0000-0000-0000-000000000002', false);
select public.join_household(:'s2', 'Bo');
select set_config('request.jwt.claim.sub', 'ab000000-0000-0000-0000-000000000003', false);
select public.join_household(:'s3', 'Cy');
select set_config('request.jwt.claim.sub', 'ab000000-0000-0000-0000-000000000004', false);
select public.join_household(:'s4', 'Di');
select set_config('request.jwt.claim.sub', 'ab000000-0000-0000-0000-000000000005', false);
do $$ begin
  begin
    perform public.join_household(current_setting('test.s5'), 'Ed');
    raise exception 'expected a 5th adult to be refused when joining';
  exception when check_violation then
    assert sqlerrm like '%4 adults%', sqlerrm;
  end;
end $$;
select set_config('request.jwt.claim.sub', 'ab000000-0000-0000-0000-000000000006', false);
select public.join_household(:'s6', 'Flo');
select set_config('request.jwt.claim.sub', 'ab000000-0000-0000-0000-000000000001', false);
do $$ declare hid uuid := current_setting('test.hshare')::uuid; begin
  assert (select not adults and not teens from public.invite_room(hid)), 'the household is full';
  begin
    insert into public.household_invites (household_id, kind) values (hid, 'teen');
    raise exception 'expected no invite for a 3rd kid or teen on Free';
  exception when check_violation then null;
  end;
  -- Without the pet there is a dependent's place free, but not a kid's.
  update public.members set archived_at = now() where household_id = hid and name = 'Rex';
  begin
    insert into public.members (household_id, name, kind) values (hid, 'Third', 'kid');
    raise exception 'expected a 3rd kid to be refused on Free';
  exception when check_violation then null;
  end;
  update public.members set archived_at = null where household_id = hid and name = 'Rex';
  begin
    update public.members set kind = 'kid' where household_id = hid and name = 'Rex';
    raise exception 'expected turning a pet into a 3rd kid to be refused on Free';
  exception when check_violation then null;
  end;
  update public.members set kind = 'teen' where household_id = hid and name = 'Kip';
  -- A teen already here can still get their own sign-in.
  insert into public.household_invites (household_id, kind, member_id, access)
  select hid, 'teen', id, 'own' from public.members where household_id = hid and name = 'Kip';
  -- Someone leaving makes room again.
  update public.members set archived_at = now() where household_id = hid and name = 'Di';
  assert (select adults from public.invite_room(hid)), 'a place opens when an adult leaves';
end $$;
-- Others learn nothing about the household.
select set_config('request.jwt.claim.sub', 'ab000000-0000-0000-0000-000000000007', false);
do $$ begin
  assert not exists (select 1 from public.invite_room(current_setting('test.hshare')::uuid)), 'outsiders get no answer';
end $$;
reset role;
-- After the offer, a household that grew past the limits keeps everyone.
update public.app_settings set free_access_until = now() + interval '1 day';
insert into public.members (household_id, name, kind) values (:'hshare', 'Third', 'kid');
update public.app_settings set free_access_until = now() - interval '1 day';
update public.members set name = 'Third, renamed' where household_id = :'hshare' and name = 'Third';
do $$ begin
  assert (select count(*) from public.members where household_id = current_setting('test.hshare')::uuid
             and kind in ('kid', 'teen') and archived_at is null) = 3, 'nobody is removed when the offer ends';
end $$;
-- Plus lifts the kid limit, not the adult one.
insert into public.subscriptions (user_id, plan, status) values ('ab000000-0000-0000-0000-000000000001', 'plus', 'active');
insert into public.members (household_id, name, kind) values (:'hshare', 'Fourth', 'kid');
update public.members set archived_at = null where household_id = :'hshare' and name = 'Di';
set role authenticated;
select set_config('request.jwt.claim.sub', 'ab000000-0000-0000-0000-000000000001', false);
do $$ begin
  assert (select not adults and teens from public.invite_room(current_setting('test.hshare')::uuid)),
    'Plus has room for more teens, and still 4 adults';
end $$;
reset role;
-- Promo codes with a fixed end (the early testers' Pro ends on 30 April 2027
-- for everyone): Pro ends on that day whenever the code is used, and a code
-- whose end has passed gives nothing.
insert into private.promo_codes (code_hash, valid_until, ends_at, batch) values
  (encode(sha256(convert_to('KINFIXD2345', 'UTF8')), 'hex'), now() + interval '1 year', date_trunc('second', now()) + interval '100 days', 'fixed test'),
  (encode(sha256(convert_to('KINPAST2345', 'UTF8')), 'hex'), now() + interval '1 year', now() - interval '1 day', 'fixed test');
insert into auth.users (id, email) values ('f9999999-9999-9999-9999-999999999999', 'fixed@example.com');
set role authenticated;
select set_config('request.jwt.claim.sub', 'f9999999-9999-9999-9999-999999999999', false);
do $$
declare r record;
begin
  assert not exists (select 1 from public.redeem_promo_code('KIN-PAST-2345')), 'a code whose end has passed gives nothing';
  select * into r from public.redeem_promo_code('KIN-FIXD-2345');
  assert r.plan = 'pro', 'a fixed-end code gives Pro';
  assert r.plan_ends_at > now() + interval '99 days', 'Pro runs to the fixed day';
end $$;
reset role;
do $$ begin
  assert (select plan_ends_at = ends_at from private.promo_codes where redeemed_by = 'f9999999-9999-9999-9999-999999999999'),
    'Pro ends on the code''s fixed day';
  assert (select redeemed_by is null from private.promo_codes where code_hash = encode(sha256(convert_to('KINPAST2345', 'UTF8')), 'hex')),
    'the expired code stays unused';
end $$;

reset role;

select 'All Kinroot RLS tests passed' as result;
