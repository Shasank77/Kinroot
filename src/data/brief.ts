import { useEffect } from 'react';

import { buildBrief, planBriefNotifications, type DayBrief } from '@/domain/brief';
import { routinesForDay } from '@/domain/family';
import { totalIncome } from '@/domain/pay';
import { PLANS } from '@/domain/plans';
import { addDays, startOfDay } from '@/domain/recurrence';
import { groupByDay } from '@/domain/timeline';
import { payPeriodFor } from '@/domain/work';
import { currencySymbol } from '@/domain/moneySettings';
import { scheduleBriefNotifications } from '@/lib/notifications';

import {
  useIncome,
  useJobs,
  useMembers,
  useMoney,
  useMyHousehold,
  useMyPlan,
  useRoutines,
  useShoppingList,
  useTimeline,
  useUpcoming,
  useWorkEntries,
} from './hooks';

/** How many days ahead briefs are built, for the phone notifications. */
export const BRIEF_DAYS = 8;

/**
 * The signed-in person's brief for today and each of the next days. It is
 * built on the device from the household's own data, so it works offline
 * and needs no server job. Undefined while the data loads.
 */
export function useDayBriefs(): DayBrief[] | undefined {
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const plan = useMyPlan().data ?? 'free';
  const members = useMembers().data;
  const isAdult = me?.kind === 'adult';

  const today = startOfDay(new Date());
  const from = today;
  const to = addDays(today, BRIEF_DAYS);

  const timeline = useTimeline(from, to);
  const routines = useRoutines().data;
  const jobs = useJobs();
  const jobList = isAdult ? jobs.data : [];

  // Work from the earliest pay period start, so income so far adds up.
  const { currency } = useMoney();
  const periods = (jobList ?? []).map((job) => ({ job, period: payPeriodFor(today, job.payCycle, job.payCycleAnchor) }));
  const workFrom = new Date(Math.min(from.getTime(), ...periods.map((p) => p.period.start.getTime())));
  const work = useWorkEntries(workFrom, to);
  const workList = isAdult ? work.data : [];

  const tier = PLANS[plan].tier;
  const pays = useIncome(isAdult && tier !== 'free' ? work.data : undefined, workFrom, to);
  const upcomingList = useUpcoming();
  const shopping = useShoppingList();

  if (!me || !members || !timeline.items || !routines || !jobList || !workList || !upcomingList) return undefined;

  const now = new Date();
  let income: number | undefined;
  if (tier !== 'free' && isAdult && periods.length > 0 && pays) {
    income = periods.reduce(
      (sum, { job, period }) =>
        sum +
        totalIncome(
          pays.filter((p) => p.jobId === job.id),
          workList,
          period.start,
          new Date(Math.min(now.getTime(), period.end.getTime())),
        ).total,
      0,
    );
  }

  const names = new Map(members.map((m) => [m.id, m.name]));
  const toBuy = (shopping.items ?? []).filter((i) => !i.checkedAt).length;

  return groupByDay(timeline.items, from, BRIEF_DAYS).map((day, index) => {
    const dayEnd = addDays(day.date, 1);
    return {
      date: day.date,
      brief: buildBrief({
        tier,
        meId: me.id,
        names,
        items: day.items,
        routines: routinesForDay(routines, day.date),
        myWork: workList.filter((w) => {
          const start = new Date(w.startsAt);
          return start >= day.date && start < dayEnd;
        }),
        jobs: jobList,
        // Income and the shopping list are only known for today.
        incomeThisPeriod: index === 0 ? income : undefined,
        incomeSymbol: currencySymbol(currency),
        upcoming: upcomingList
          .map((u) => ({ ...u, daysAway: u.daysAway - index }))
          .filter((u) => u.daysAway >= 0),
        shoppingToBuy: index === 0 ? toBuy : 0,
      }),
    };
  });
}

/**
 * Keeps the phone's brief notifications in step with the household's
 * plans and the person's brief settings. Mounted once, in the tabs layout.
 */
export function useBriefNotifications(): void {
  const me = useMyHousehold().data?.me;
  const days = useDayBriefs();
  const planned =
    me && days
      ? planBriefNotifications(days, { enabled: me.briefEnabled, morning: me.briefTime, evening: me.eveningBriefTime }, new Date())
      : undefined;
  // Only reschedule when what would be shown actually changes.
  const signature = planned?.map((p) => `${p.identifier}|${p.at.getTime()}|${p.body}`).join('\n');
  useEffect(() => {
    if (!planned) return;
    scheduleBriefNotifications(planned).catch(() => {
      // A failed schedule only means no phone reminder; the brief still shows on Today.
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}
