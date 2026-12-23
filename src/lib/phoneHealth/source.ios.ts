import { sleepMinutesFor } from '@/domain/phoneHealth';
import { addDays } from '@/domain/recurrence';

import type { PhoneHealthSource } from './types';

const STEPS = 'HKQuantityTypeIdentifierStepCount';
const EXERCISE = 'HKQuantityTypeIdentifierAppleExerciseTime';
const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis';
/** HKCategoryValueSleepAnalysis: asleep, core, deep and REM. 0 is in bed and 2 is awake. */
const ASLEEP = [1, 3, 4, 5];

// Loaded when first needed: the import fails in Expo Go and in builds made
// before Apple Health was added, and the app must still open there.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- a dynamic import can't be tested in Jest
const load = async () => require('@kingstinct/react-native-healthkit') as typeof import('@kingstinct/react-native-healthkit');

const orNull = <T>(work: Promise<T | null>): Promise<T | null> => work.catch(() => null);

export const source: PhoneHealthSource = {
  async store() {
    try {
      return (await load()).isHealthDataAvailable() ? 'ready' : 'unavailable';
    } catch {
      return 'unavailable';
    }
  },

  // Apple never says whether reading was allowed, so this only means the page was answered.
  async ask() {
    return (await load()).requestAuthorization({ toRead: [STEPS, EXERCISE, SLEEP] });
  },

  async read(day) {
    const none = { steps: null, sleepMinutes: null, activeMinutes: null };
    const health = await load().catch(() => null);
    if (!health) return none;
    const date = { startDate: day, endDate: addDays(day, 1) };
    const [steps, activeMinutes, sleepMinutes] = await Promise.all([
      orNull(
        health
          .queryStatisticsForQuantity(STEPS, ['cumulativeSum'], { filter: { date }, unit: 'count' })
          .then((r) => (r.sumQuantity ? Math.round(r.sumQuantity.quantity) : null)),
      ),
      orNull(
        health
          .queryStatisticsForQuantity(EXERCISE, ['cumulativeSum'], { filter: { date }, unit: 'min' })
          .then((r) => (r.sumQuantity ? Math.round(r.sumQuantity.quantity) : null)),
      ),
      orNull(
        health
          .queryCategorySamples(SLEEP, { filter: { date: { startDate: addDays(day, -1), endDate: date.endDate } }, limit: 0 })
          .then((samples) =>
            sleepMinutesFor(
              day,
              samples.filter((s) => ASLEEP.includes(s.value)).map((s) => ({ start: new Date(s.startDate), end: new Date(s.endDate) })),
            ),
          ),
      ),
    ]);
    return { steps, sleepMinutes, activeMinutes };
  },
};
