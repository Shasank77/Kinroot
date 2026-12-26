-- The shopping list offers what the household often buys. Cleared items are
-- deleted, so how often each name was ticked off is counted here.
create table public.usual_items (
  household_id uuid not null references public.households (id) on delete cascade,
  -- The name in small letters, so "Milk" and "milk" are one thing.
  item_key text not null check (char_length(item_key) between 1 and 200),
  name text not null check (char_length(name) between 1 and 120),
  times int not null default 1 check (times > 0),
  last_at timestamptz not null default now(),
  primary key (household_id, item_key)
);

alter table public.usual_items enable row level security;

-- Only the counting below writes here.
revoke all on public.usual_items from anon, authenticated;
grant select on public.usual_items to authenticated;
create policy "household reads usual items" on public.usual_items
  for select to authenticated using (private.can(household_id, 'shopping', 'view'));

create function private.count_usual_item() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  key text := lower(btrim(new.name));
begin
  if key = '' then return null; end if;
  if new.checked_at is not null then
    insert into public.usual_items as u (household_id, item_key, name) values (new.household_id, key, btrim(new.name))
      on conflict (household_id, item_key) do update set times = least(u.times + 1, 100000), name = excluded.name, last_at = now();
    -- A household keeps its newest 300, so the table can't be filled up.
    delete from public.usual_items u
     where u.household_id = new.household_id
       and u.item_key in (select o.item_key from public.usual_items o
                           where o.household_id = new.household_id
                           order by o.last_at desc, o.item_key offset 300);
  else
    -- A wrong tap taken back doesn't count.
    delete from public.usual_items u where u.household_id = new.household_id and u.item_key = key and u.times = 1;
    update public.usual_items u set times = u.times - 1 where u.household_id = new.household_id and u.item_key = key;
  end if;
  return null;
end;
$$;
revoke all on function private.count_usual_item() from public, anon, authenticated;

create trigger shopping_items_count_usual after update of checked_at on public.shopping_items
  for each row when ((new.checked_at is null) <> (old.checked_at is null))
  execute function private.count_usual_item();

-- What is ticked right now counts as bought once.
insert into public.usual_items (household_id, item_key, name, times, last_at)
select household_id, lower(btrim(name)), (array_agg(btrim(name) order by checked_at desc))[1], count(*), max(checked_at)
  from public.shopping_items
 where checked_at is not null and btrim(name) <> ''
 group by household_id, lower(btrim(name));

-- Four more colours, so larger households don't share violet. In the order of memberColours in src/theme/tokens.ts.
create or replace function private.pick_member_colour() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  free text;
begin
  select c.colour into free
    from unnest(array['#8B5CF6', '#F59E0B', '#F97362', '#0EA5E9', '#16A34A', '#BE185D', '#1D4ED8', '#92400E', '#84CC16', '#D946EF'])
         with ordinality as c(colour, place)
   where not exists (select 1 from public.members m
                      where m.household_id = new.household_id and m.id is distinct from new.id
                        and m.archived_at is null and upper(m.colour) = c.colour)
   order by c.place
   limit 1;
  new.colour := coalesce(free, '#8B5CF6');
  return new;
end;
$$;
