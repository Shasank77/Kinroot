import { router, useSegments } from 'expo-router';
import { useEffect } from 'react';

import { useMyHousehold } from '@/data/hooks';

import { leaveOpenForm } from './leaveForm';

/** Pages that work without a household. The tabs send people to onboarding themselves. */
const FINE_WITHOUT: string[] = ['(tabs)', 'onboarding', 'help', 'welcome', 'sign-in', 'sign-up', 'join'];

/**
 * Goes back to the tabs when someone is removed from their household, or opens a link without having one.
 * Every other page needs a household and would say "Loading…" for good.
 */
export function useLeaveWithoutHousehold() {
  const { data, isSuccess, isFetching } = useMyHousehold();
  const page: string | undefined = useSegments()[0];
  const stuck = isSuccess && !isFetching && !data && !!page && !FINE_WITHOUT.includes(page);
  useEffect(() => {
    if (stuck) leaveOpenForm(() => router.dismissTo('/'));
  }, [stuck]);
}
