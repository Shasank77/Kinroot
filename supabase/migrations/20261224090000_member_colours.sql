-- People who join a household all got the first colour, so nobody could tell whose plans were whose.
-- Someone who signs in now gets the first colour no one else there has. They can change it later.
create function private.pick_member_colour() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  free text;
begin
  -- The colours people can pick, in the order of memberColours in src/theme/tokens.ts.
  select c.colour into free
    from unnest(array['#0F766E', '#F59E0B', '#F97362', '#8B5CF6', '#0EA5E9', '#16A34A']) with ordinality as c(colour, place)
   where not exists (select 1 from public.members m
                      where m.household_id = new.household_id and m.archived_at is null and upper(m.colour) = c.colour)
   order by c.place
   limit 1;
  new.colour := coalesce(free, new.colour);
  return new;
end;
$$;
revoke all on function private.pick_member_colour() from public, anon, authenticated;

create trigger members_pick_colour before insert on public.members
  for each row when (new.user_id is not null and upper(new.colour) = '#0F766E')
  execute function private.pick_member_colour();
