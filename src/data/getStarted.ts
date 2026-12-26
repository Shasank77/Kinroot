import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { isPrimaryHolder } from '@/domain/access';
import { NO_START_CHOICES, parseStartChoices, startSteps, visibleStartSteps, type StartChoices, type StartStep, type StartStepId } from '@/domain/getStarted';
import { addDays } from '@/domain/recurrence';
import { useToday } from '@/lib/useNow';

import { keys, useJobs, useMembers, useMyHousehold, useWorkEntries } from './hooks';
import { useNotifyPermission } from './reminders';
import { useRepo } from './RepoProvider';

const storageKey = (memberId: string) => `kinroot-get-started-${memberId}`;

/** The Get started steps to show now: none while loading, once done, or after hiding them. */
export function useGetStarted(): { steps: StartStep[]; hasJob: boolean; skip(id: StartStepId): void; hide(): void; /** Set when steps still to do were hidden or skipped. */ bringBack?: () => void } {
  const repo = useRepo();
  const client = useQueryClient();
  const today = useToday();
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const adult = me?.kind === 'adult';

  // The 'phone' key keeps it out of the offline cache.
  const choicesKey = ['phone', 'get-started', me?.id];
  const choices = useQuery({
    queryKey: choicesKey,
    queryFn: async () => parseStartChoices(await AsyncStorage.getItem(storageKey(me!.id))),
    enabled: !!me,
    networkMode: 'always',
    staleTime: Infinity,
  }).data;
  const save = useMutation({
    mutationFn: async (next: StartChoices) => {
      client.setQueryData(choicesKey, next);
      await AsyncStorage.setItem(storageKey(me!.id), JSON.stringify(next));
    },
    networkMode: 'always',
  });

  const members = useMembers().data;
  const jobs = useJobs().data;
  const work = useWorkEntries(addDays(today, -30), addDays(today, 90)).data;
  const from = addDays(today, -30);
  const to = addDays(today, 365);
  const events = useQuery({
    queryKey: keys.events(mine?.household.id, from.getTime(), to.getTime()),
    queryFn: () => repo.listEvents(mine!.household.id, from, to),
    enabled: !!mine && !!choices,
  }).data;
  const { status } = useNotifyPermission();

  const ready = !!me && !!choices && !!members && !!events && !!status && (!adult || (!!jobs && !!work));
  const all = ready
    ? startSteps({
          me,
          isPrimary: isPrimaryHolder(mine.household, me),
          memberCount: members.length,
          jobCount: jobs?.length ?? 0,
          hasWork: !!work?.length,
          hasEvent: events.length > 0,
          notificationsAllowed: status === 'unsupported' ? null : status === 'allowed',
        })
    : [];
  const steps = choices ? visibleStartSteps(all, choices) : [];

  return {
    steps,
    hasJob: !!jobs?.length,
    skip: (id) => choices && save.mutate({ ...choices, skipped: [...choices.skipped, id] }),
    bringBack: visibleStartSteps(all, NO_START_CHOICES).length > steps.length ? () => save.mutate(NO_START_CHOICES) : undefined,
    hide: () => choices && save.mutate({ ...choices, hidden: true }),
  };
}
