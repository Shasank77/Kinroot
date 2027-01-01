-- Quick picks: the everyday items a household adds to its shopping list with
-- one tap. Null means the ones the app starts with (DEFAULT_QUICK_PICKS in
-- src/domain/shopping.ts). Whoever may edit the shopping list may change them,
-- through the policies the table already has.
alter table public.shopping_lists add column quick_picks text[]
  constraint shopping_lists_quick_picks_check check (
    cardinality(quick_picks) <= 15
    and coalesce(array_ndims(quick_picks), 1) = 1
    and array_position(quick_picks, null) is null
    and array_position(quick_picks, '') is null
    and char_length(array_to_string(quick_picks, '')) <= 15 * 40
  );

-- The household's other open screens follow a change.
alter table public.shopping_lists replica identity full;
do $$ begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.shopping_lists;
  end if;
end $$;
