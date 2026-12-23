import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

/**
 * Live sync: when anyone in the household changes one of these tables,
 * Supabase Realtime tells this phone and the matching screens reload.
 * Row-level security still decides what each person receives.
 */
const TABLES: { table: string; keys: string[] }[] = [
  { table: 'shopping_items', keys: ['shopping'] },
  { table: 'routine_checks', keys: ['checks'] },
  { table: 'routine_items', keys: ['routines'] },
  { table: 'routines', keys: ['routines'] },
  { table: 'tasks', keys: ['tasks'] },
  { table: 'notifications', keys: ['notices'] },
  { table: 'events', keys: ['events', 'event'] },
  { table: 'activities', keys: ['activities'] },
  { table: 'activity_reminders', keys: ['reminders'] },
  // Permissions live on the member, so what this person may see can change with it.
  {
    table: 'members',
    keys: ['members', 'my-household', 'events', 'event', 'activities', 'routines', 'checks', 'tasks', 'shopping', 'busy', 'invites'],
  },
  { table: 'challenges', keys: ['challenges'] },
  { table: 'challenge_minutes', keys: ['challenges'] },
  { table: 'work_entries', keys: ['busy', 'work'] },
];

/** Supabase hands back the same channel for a repeated name, and adding to one in use fails. */
let channelCount = 0;

export function useLiveHousehold(householdId: string | undefined) {
  const client = useQueryClient();
  useEffect(() => {
    if (!supabase || !householdId) return;
    const sb = supabase;
    const channel = sb.channel(`household:${householdId}:${++channelCount}`);
    for (const { table, keys } of TABLES) {
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table, filter: `household_id=eq.${householdId}` },
        () => keys.forEach((key) => client.invalidateQueries({ queryKey: [key] })),
      );
    }
    channel.subscribe();
    return () => {
      sb.removeChannel(channel);
    };
  }, [client, householdId]);
}
