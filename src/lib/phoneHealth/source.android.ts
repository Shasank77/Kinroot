import type { Interval } from '@/domain/health';
import { sleepMinutesFor } from '@/domain/phoneHealth';
import { addDays } from '@/domain/recurrence';

import type { PhoneHealthSource } from './types';

const RECORDS = ['Steps', 'SleepSession', 'ExerciseSession'] as const;
/** SdkAvailabilityStatus. 1 is a phone that can't have Health Connect. */
const SDK_NEEDS_APP = 2;
const SDK_READY = 3;
/** SleepStageType: sleeping, light, deep and REM. The rest are awake or out of bed. */
const ASLEEP = [2, 4, 5, 6];

// Loaded when first needed: the native part is missing in Expo Go and in
// builds made before Health Connect was added.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a dynamic import can't be tested in Jest
const load = async () => require('react-native-health-connect') as typeof import('react-native-health-connect');

const orNull = <T>(work: Promise<T | null>): Promise<T | null> => work.catch(() => null);

export const source: PhoneHealthSource = {
  async store() {
    try {
      const status = await (await load()).getSdkStatus();
      if (status === SDK_READY) return 'ready';
      return status === SDK_NEEDS_APP ? 'needs-app' : 'unavailable';
    } catch {
      return 'unavailable';
    }
  },

  async ask() {
    const health = await load();
    await health.initialize();
    const granted = await health.requestPermission(RECORDS.map((recordType) => ({ accessType: 'read' as const, recordType })));
    return granted.length > 0;
  },

  async read(day) {
    const none = { steps: null, sleepMinutes: null, activeMinutes: null };
    const health = await load().catch(() => null);
    if (!health || !(await health.initialize().catch(() => false))) return none;
    const today = { operator: 'between' as const, startTime: day.toISOString(), endTime: addDays(day, 1).toISOString() };
    // Reading something that isn't allowed is refused, which leaves it null.
    const [steps, activeMinutes, sleepMinutes] = await Promise.all([
      orNull(health.aggregateRecord({ recordType: 'Steps', timeRangeFilter: today }).then((r) => r.COUNT_TOTAL || null)),
      orNull(
        health
          .aggregateRecord({ recordType: 'ExerciseSession', timeRangeFilter: today })
          .then((r) => Math.round((r.EXERCISE_DURATION_TOTAL?.inSeconds ?? 0) / 60) || null),
      ),
      orNull(
        health
          .readRecords('SleepSession', { timeRangeFilter: { ...today, startTime: addDays(day, -1).toISOString() } })
          .then(({ records }) =>
            sleepMinutesFor(
              day,
              records.flatMap((record): Interval[] => {
                const stages = (record.stages ?? []).filter((s) => ASLEEP.includes(s.stage));
                // Some apps save only when the sleep started and ended.
                return (stages.length ? stages : [record]).map((s) => ({ start: new Date(s.startTime), end: new Date(s.endTime) }));
              }),
            ),
          ),
      ),
    ]);
    return { steps, sleepMinutes, activeMinutes };
  },
};
