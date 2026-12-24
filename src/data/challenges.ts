/** Family challenges: shared with the whole household. */
import { useMutation, useQuery, useQueryClient, type MutationMeta } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { autoMinutes, FINISHED_DAYS, type ChallengeInput } from '@/domain/challenges';
import { toDateText } from '@/domain/eventInput';
import { workoutMinutes } from '@/domain/health';
import { addDays, startOfDay } from '@/domain/recurrence';
import { FROM_FORM } from '@/lib/offlineSaves';
import { useNow, useToday } from '@/lib/useNow';

import { useHealthSettings, usePhoneHealthChoices, usePhoneHealthDay, useWorkouts } from './health';
import { useMyHousehold } from './hooks';
import { useRepo } from './RepoProvider';

export function useChallenges() {
  const repo = useRepo();
  const householdId = useMyHousehold().data?.household.id;
  const endingFrom = toDateText(addDays(useToday(), -FINISHED_DAYS));
  return useQuery({
    queryKey: ['challenges', householdId, endingFrom],
    queryFn: () => repo.listChallenges(householdId!, endingFrom),
    enabled: !!householdId,
  });
}

function useChallengeChange<T>(change: (repo: ReturnType<typeof useRepo>, mine: { householdId: string; meId: string }, input: T) => Promise<void>, meta?: MutationMeta) {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const client = useQueryClient();
  return useMutation({
    meta,
    mutationFn: (input: T) => change(repo, { householdId: mine!.household.id, meId: mine!.me.id }, input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['challenges'] }),
  });
}

export function useSaveChallenge() {
  return useChallengeChange(
    (repo, mine, { id, input }: { id?: string; input: ChallengeInput }) => repo.saveChallenge(mine.householdId, mine.meId, id ?? null, input),
    FROM_FORM,
  );
}

export function useDeleteChallenge() {
  return useChallengeChange((repo, _mine, id: string) => repo.deleteChallenge(id), FROM_FORM);
}

export function useAddChallengeMinutes() {
  return useChallengeChange((repo, mine, input: { challengeId: string; memberId: string; onDate: string; minutes: number }) =>
    repo.addChallengeMinutes({ ...input, householdId: mine.householdId, addedBy: mine.meId }),
  );
}

export function useDeleteChallengeMinutes() {
  return useChallengeChange((repo, _mine, id: string) => repo.deleteChallengeMinutes(id));
}

/** Only a phone adds minutes by itself, so a browser left open can't replace them with fewer. */
export const canShareMinutes = Platform.OS !== 'web';

/**
 * Once the person turns it on, adds their active minutes for yesterday and
 * today to running challenges. Only the number of minutes leaves the phone.
 * Mounted once, in the tabs layout.
 */
export function useSyncChallengeMinutes(): void {
  const repo = useRepo();
  const client = useQueryClient();
  const now = useNow();
  const me = useMyHousehold().data?.me;
  const today = startOfDay(now);
  const yesterday = addDays(today, -1);
  const healthOn = !!useHealthSettings().data;
  const choices = usePhoneHealthChoices().data;
  const share = canShareMinutes && healthOn && !!choices?.shareMinutes;
  const challenges = useChallenges().data;
  const workouts = useWorkouts(yesterday, addDays(today, 1)).data;
  const phoneYesterday = usePhoneHealthDay(yesterday, share);
  const phoneToday = usePhoneHealthDay(today, share);

  // unsure: the phone gave no answer, which can also mean it was locked, so what is saved is never lowered.
  const rows: { challengeId: string; onDate: string; minutes: number; unsure: boolean }[] = [];
  if (share && challenges && workouts && !phoneToday.loading && !phoneYesterday.loading) {
    for (const [day, phone] of [[yesterday, phoneYesterday], [today, phoneToday]] as const) {
      const onDate = toDateText(day);
      const done = workouts.filter((w) => w.doneAt && toDateText(new Date(w.startsAt)) === onDate).reduce((sum, w) => sum + workoutMinutes(w), 0);
      const minutes = autoMinutes(phone.day?.activeMinutes ?? null, done);
      const unsure = phone.on && phone.day?.activeMinutes == null;
      for (const c of challenges) {
        if (c.startsOn <= onDate && onDate <= c.endsOn) rows.push({ challengeId: c.id, onDate, minutes, unsure });
      }
    }
  }
  // Sent only when this phone's own numbers change, so two phones never answer each other.
  const signature = rows.length && me ? `${me.id}|${rows.map((r) => `${r.challengeId}:${r.onDate}:${r.minutes}`).join(',')}` : '';
  useEffect(() => {
    if (!signature || !me) return;
    const saved = (r: (typeof rows)[number]) =>
      challenges
        ?.find((c) => c.id === r.challengeId)
        ?.minutes.find((m) => m.source === 'auto' && m.memberId === me.id && m.onDate === r.onDate)?.minutes ?? 0;
    const changed = rows.filter((r) => (r.unsure ? r.minutes > saved(r) : r.minutes !== saved(r)));
    if (changed.length === 0) return;
    Promise.all(changed.map((r) => repo.setAutoMinutes(r.challengeId, me.id, r.onDate, r.minutes)))
      .then(() => client.invalidateQueries({ queryKey: ['challenges'] }))
      .catch(() => {
        // Tried again when the minutes change or the app next opens.
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
