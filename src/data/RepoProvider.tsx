import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';

import { useAuth } from '@/lib/auth';
import { watchOfflineSaves } from '@/lib/offlineSaves';
import { clearReminderNotifications } from '@/lib/notifications';
import { startOnlineTracking } from '@/lib/online';
import { supabase } from '@/lib/supabase';

import { CACHE_MAX_AGE, CACHE_STORAGE_KEY, cacheBuster, deserialiseCache, forgetHouseholdWhenRemoved, serialiseCache, shouldPersistQuery } from './offline';
import { createSampleRepo } from './sampleRepo';
import { createSupabaseRepo } from './supabaseRepo';
import type { HouseholdRepo } from './types';

const RepoContext = createContext<HouseholdRepo | null>(null);

function makeQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      // Keep data long enough to show it offline for a week.
      queries: { staleTime: 30_000, retry: 1, gcTime: CACHE_MAX_AGE },
    },
  });
}

export function RepoProvider({ children, repo }: { children: ReactNode; repo?: HouseholdRepo }) {
  const [value] = useState<HouseholdRepo>(
    () => repo ?? (supabase ? createSupabaseRepo(supabase) : createSampleRepo()),
  );
  const [queryClient] = useState(makeQueryClient);
  const { session, sampleMode, ready } = useAuth();
  const userId = session?.user.id ?? null;

  useEffect(startOnlineTracking, []);
  useEffect(() => watchOfflineSaves(queryClient), [queryClient]);

  // Sample mode and tests keep everything in memory.
  const persist = !repo && !sampleMode;
  const [persister] = useState(() =>
    createAsyncStoragePersister({
      storage: AsyncStorage,
      key: CACHE_STORAGE_KEY,
      throttleTime: 1_000,
      serialize: serialiseCache,
      deserialize: deserialiseCache,
    }),
  );

  // Someone removed from their household keeps none of its plans on this device.
  useEffect(
    () =>
      forgetHouseholdWhenRemoved(queryClient, () => {
        clearReminderNotifications().catch(() => undefined);
      }),
    [queryClient],
  );

  // Signing out, or another person signing in, wipes what was saved.
  const lastUser = useRef(userId);
  useEffect(() => {
    if (lastUser.current && lastUser.current !== userId) {
      queryClient.clear();
      Promise.resolve(persister.removeClient()).catch(() => undefined);
    }
    lastUser.current = userId;
  }, [userId, queryClient, persister]);

  const content = <RepoContext.Provider value={value}>{children}</RepoContext.Provider>;
  // Wait for the saved sign-in, so the cache is matched to the right person.
  if (persist && !ready) return null;
  if (!persist) return <QueryClientProvider client={queryClient}>{content}</QueryClientProvider>;
  return (
    <PersistQueryClientProvider
      client={queryClient}
      // Saved data shows first, so check straight away that the person is still in the household.
      onSuccess={() => queryClient.invalidateQueries({ queryKey: ['my-household'] })}
      persistOptions={{
        persister,
        maxAge: CACHE_MAX_AGE,
        buster: cacheBuster(userId),
        dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
      }}>
      {content}
    </PersistQueryClientProvider>
  );
}

export function useRepo(): HouseholdRepo {
  const value = useContext(RepoContext);
  if (!value) throw new Error('useRepo must be used inside RepoProvider');
  return value;
}
