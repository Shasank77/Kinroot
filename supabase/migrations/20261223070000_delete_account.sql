-- Account deletion, started by the person themselves from the Me tab.
--
-- What goes, at once and for good:
--   * their place in each household, and everything that belongs to it
--     (their jobs, pay rules and work log, their calendar links, devices,
--     notifications, briefs, routines and activities);
--   * their subscription record, a Family plan they own, their place in
--     someone else's Family plan, their promo code tries and their login.
-- What stays when another adult is in the household: the household and
-- everything shared in it (events, shopping, other people's routines and
-- dependents). Their name comes off shared items, because those columns are
-- "on delete set null".
-- When they are the last adult, the whole household goes, dependents and
-- teens' places included.
--
-- A promo code they used stays marked as used (its redeemed_by keeps a bare
-- id that no longer points to anyone), so it can't be used a second time.

-- Who else is affected, so the app can warn before anything is deleted.
create function public.account_deletion_preview()
returns table (
  household_id uuid,
  household_name text,
  deletes_household boolean,
  other_adults integer,
  teens_with_login integer,
  dependents integer
)
language sql stable security definer set search_path = '' as $$
  select h.id,
         h.name,
         me.kind = 'adult' and me.archived_at is null and not exists (
           select 1 from public.members o
            where o.household_id = h.id and o.kind = 'adult' and o.archived_at is null
              and o.user_id is distinct from auth.uid()),
         (select count(*)::integer from public.members o
           where o.household_id = h.id and o.kind = 'adult' and o.archived_at is null
             and o.user_id is distinct from auth.uid()),
         (select count(*)::integer from public.members o
           where o.household_id = h.id and o.kind = 'teen' and o.user_id is not null
             and o.archived_at is null and o.user_id is distinct from auth.uid()),
         (select count(*)::integer from public.members o
           where o.household_id = h.id and o.user_id is null and o.archived_at is null)
    from public.members me
    join public.households h on h.id = me.household_id
   where me.user_id = auth.uid()
   order by h.created_at;
$$;

create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  mine record;
  next_adult uuid;
begin
  if uid is null then
    raise exception 'Sign in to delete your account' using errcode = 'insufficient_privilege';
  end if;

  for mine in
    select m.id, m.household_id, m.kind, m.archived_at
      from public.members m
     where m.user_id = uid
  loop
    select o.user_id into next_adult
      from public.members o
     where o.household_id = mine.household_id and o.kind = 'adult'
       and o.archived_at is null and o.user_id is distinct from uid
     order by o.created_at
     limit 1;

    if next_adult is null and mine.kind = 'adult' and mine.archived_at is null then
      -- Last adult: the household and everything in it goes.
      delete from public.households where id = mine.household_id;
    else
      -- Others stay: remove only this person's place and their own data.
      delete from public.household_invites
       where household_id = mine.household_id and created_by = uid and accepted_at is null;
      update public.household_invites set accepted_by = null
       where household_id = mine.household_id and accepted_by = uid;
      if next_adult is not null then
        update public.households set created_by = next_adult
         where id = mine.household_id and created_by = uid;
      end if;
      delete from public.members where id = mine.id;
    end if;
  end loop;

  delete from public.subscriptions where user_id = uid;
  delete from public.family_groups where owner_user_id = uid;
  delete from public.family_group_members where user_id = uid;
  delete from private.promo_attempts where user_id = uid;
  -- The login itself (Supabase also removes its sessions and identities).
  delete from auth.users where id = uid;
end;
$$;

revoke all on function public.account_deletion_preview() from public, anon;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.account_deletion_preview() to authenticated;
grant execute on function public.delete_my_account() to authenticated;
