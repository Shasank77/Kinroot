import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useContext, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';

import { createSampleRepo } from './sampleRepo';
import { createSupabaseRepo } from './supabaseRepo';
import type { HouseholdRepo } from './types';

const RepoContext = createContext<HouseholdRepo | null>(null);

export function RepoProvider({ children, repo }: { children: ReactNode; repo?: HouseholdRepo }) {
  const [value] = useState<HouseholdRepo>(
    () => repo ?? (supabase ? createSupabaseRepo(supabase) : createSampleRepo()),
  );
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { staleTime: 30_000, retry: 1 } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <RepoContext.Provider value={value}>{children}</RepoContext.Provider>
    </QueryClientProvider>
  );
}

export function useRepo(): HouseholdRepo {
  const value = useContext(RepoContext);
  if (!value) throw new Error('useRepo must be used inside RepoProvider');
  return value;
}
