-- Teal marks Kinroot's buttons and links, so people no longer get it as their own colour.
-- The column still starts as teal, which now only means nobody has picked a colour yet.
create or replace function private.pick_member_colour() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  free text;
begin
  -- The colours people can pick, in the order of memberColours in src/theme/tokens.ts.
  select c.colour into free
    from unnest(array['#8B5CF6', '#F59E0B', '#F97362', '#0EA5E9', '#16A34A', '#BE185D']) with ordinality as c(colour, place)
   where not exists (select 1 from public.members m
                      where m.household_id = new.household_id and m.id is distinct from new.id
                        and m.archived_at is null and upper(m.colour) = c.colour)
   order by c.place
   limit 1;
  new.colour := coalesce(free, '#8B5CF6');
  return new;
end;
$$;

-- Also for people without a sign-in, whose colour an older app may still send as teal.
drop trigger members_pick_colour on public.members;
create trigger members_pick_colour before insert on public.members
  for each row when (upper(new.colour) = '#0F766E')
  execute function private.pick_member_colour();

create trigger members_change_teal before update of colour on public.members
  for each row when (upper(new.colour) = '#0F766E')
  execute function private.pick_member_colour();

-- Everyone who is teal now moves to a colour nobody else in their household has, one at a time
-- so that each sees the colours given before it.
do $$
declare
  person record;
begin
  for person in select id from public.members where upper(colour) = '#0F766E' order by archived_at nulls first, created_at, id loop
    update public.members set colour = '#0F766E' where id = person.id;
  end loop;
end;
$$;
