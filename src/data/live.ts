import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

/**
 * Live sync: when anyone in the household changes one of these tables,
 * Supabase Realtime tells this phone and the matching screens reload.
 * A new table also needs `replica identity full`, or deletions don't arrive.
 * Row-level security still decides what each person receives.
 */
const TABLES: { table: string; keys: string[] }[] = [
  { table: 'shopping_items', keys: ['shopping'] },
  { table: 'shopping_lists', keys: ['shopping'] },
  { table: 'routine_checks', keys: ['checks'] },
  { table: 'routine_items', keys: ['routines', 'people'] },
  { table: 'routines', keys: ['routines', 'people'] },
  { table: 'tasks', keys: ['tasks', 'people'] },
  { table: 'notifications', keys: ['notices'] },
  { table: 'events', keys: ['events', 'event', 'people'] },
  { table: 'activities', keys: ['activities', 'people'] },
  { table: 'plan_checks', keys: ['plan-checks'] },
  { table: 'activity_reminders', keys: ['reminders'] },
  // Permissions live on the member, so what this person may see can change with it.
  {
    table: 'members',
    keys: ['members', 'my-household', 'events', 'event', 'activities', 'routines', 'checks', 'plan-checks', 'tasks', 'shopping', 'busy', 'time-off', 'invites', 'people'],
  },
  { table: 'challenges', keys: ['challenges'] },
  { table: 'challenge_minutes', keys: ['challenges'] },
  { table: 'work_entries', keys: ['busy', 'work'] },
  { table: 'regular_shifts', keys: ['regular-shifts', 'busy', 'work'] },
  { table: 'time_off', keys: ['time-off', 'busy', 'work'] },
];

const LIVE_KEYS = new Set(TABLES.flatMap(({ keys }) => keys));

/** Supabase hands back the same channel for a repeated name, and adding to one in use fails. */
let channelCount = 0;

export function useLiveHousehold(householdId: string | undefined) {
  const client = useQueryClient();
  useEffect(() => {
    if (!supabase || !householdId) return;
    const sb = supabase;
    // One change can touch hundreds of rows, such as a year of regular shifts, so reload once for all of them.
    const changed = new Set<string>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reload = () => {
      timer = undefined;
      changed.forEach((key) => {
        // While this phone's own shopping changes are still saving, loading would undo them on screen for a moment.
        // The last one to save loads the list.
        if (key === 'shopping' && client.isMutating({ mutationKey: ['shopping', 'change'] }) > 0) return;
        client.invalidateQueries({ queryKey: [key] });
      });
      changed.clear();
    };
    const channel = sb.channel(`household:${householdId}:${++channelCount}`);
    for (const { table, keys } of TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` },
        () => {
          keys.forEach((key) => changed.add(key));
          timer ??= setTimeout(reload, 300);
        },
      );
    }
    // Changes made while the connection was down never arrive, so load again each time it comes back.
    // The first time, only what was saved on this device from before can be out of date.
    let staleBefore = Date.now();
    channel.subscribe((status) => {
      if (status !== 'SUBSCRIBED') return;
      const before = staleBefore;
      staleBefore = Infinity;
      client.invalidateQueries({
        predicate: ({ queryKey, state }) => LIVE_KEYS.has(String(queryKey[0])) && state.dataUpdatedAt < before,
      });
    });
    return () => {
      clearTimeout(timer);
      sb.removeChannel(channel);
    };
  }, [client, householdId]);
}
