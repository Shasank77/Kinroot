import { useEffect } from 'react';

import { buildBrief, buildWeekBrief, planBriefNotifications, type Brief, type BriefInput, type DayBrief } from '@/domain/brief';
import { routinesForDay } from '@/domain/family';
import { muteDuringSleep } from '@/domain/health';
import { totalIncome } from '@/domain/pay';
import { PLANS } from '@/domain/plans';
import { addDays } from '@/domain/recurrence';
import { othersTasksDue, tasksForBrief } from '@/domain/tasks';
import { groupByDay } from '@/domain/timeline';
import { payPeriodFor, workedOnly } from '@/domain/work';
import { currencySymbol } from '@/domain/moneySettings';
import { scheduleBriefNotifications } from '@/lib/notifications';
import { useToday } from '@/lib/useNow';

import { useQuietWindows } from './health';
import {
  useAllJobs,
  useIncome,
  useJobs,
  useMoney,
  useMyHousehold,
  useMyPlan,
  usePeople,
  useRoutines,
  useShoppingList,
  useTasks,
  useTimeline,
  useUpcoming,
  useWorkEntries,
} from './hooks';

/** How many days ahead briefs are built, for the phone notifications. */
export const BRIEF_DAYS = 8;

/**
 * What the signed-in person's brief is built from, for each day from `from`.
 * It all comes from the household's own data on the device, so it works
 * offline and needs no server job. Undefined while the data loads.
 * `readEachDay` is for briefs read on their own day, like the phone's; late
 * and undated tasks go on each of those, and otherwise only on today.
 */
function useBriefInputs(from: Date, days: number, readEachDay = false): { date: Date; input: BriefInput }[] | undefined {
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const plan = useMyPlan().data ?? 'free';
  const people = usePeople();
  const isAdult = me?.kind === 'adult';

  const today = useToday();
  const to = addDays(from, days);

  const timeline = useTimeline(from, to);
  const routines = useRoutines().data;
  const tasks = useTasks();
  // The rest of the brief still shows if tasks can't be loaded.
  const taskList = tasks.data ?? (tasks.isError ? [] : undefined);
  const jobs = useAllJobs();
  const activeJobs = useJobs().data;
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

  if (!me || !people || !timeline.items || !routines || !taskList || !jobList || !workList || !upcomingList) return undefined;

  const now = new Date();
  let income: number | undefined;
  // A shift counts once it's over, not from the moment it starts.
  const finished = workList.filter((w) => new Date(w.endsAt) <= now);
  if (tier !== 'free' && isAdult && pays && activeJobs) {
    income = periods.reduce(
      (sum, { job, period }) =>
        sum +
        totalIncome(
          pays.filter((p) => p.jobId === job.id),
          finished,
          period.start,
          new Date(Math.min(now.getTime(), period.end.getTime())),
        ).total,
      0,
    );
    // Someone whose jobs are all archived, with nothing earned, has no income line.
    if (activeJobs.length === 0 && income === 0) income = undefined;
  }

  const names = new Map(people.map((p) => [p.id, p.name]));
  const toBuy = (shopping.items ?? []).filter((i) => !i.checkedAt).length;

  return groupByDay(timeline.items, from, days).map((day) => {
    // Rounded, because a day is an hour longer or shorter when daylight saving changes.
    const daysFromToday = Math.round((day.date.getTime() - today.getTime()) / 86_400_000);
    const dayEnd = addDays(day.date, 1);
    return {
      date: day.date,
      input: {
        tier,
        day: day.date,
        meId: me.id,
        names,
        items: day.items,
        routines: routinesForDay(routines, day.date),
        tasks: tasksForBrief(taskList, me.id, day.date, readEachDay || daysFromToday === 0),
        othersTasks: readEachDay ? undefined : othersTasksDue(taskList, me.id, day.date),
        myWork: workedOnly(workList).filter((w) => {
          const start = new Date(w.startsAt);
          return start >= day.date && start < dayEnd;
        }),
        jobs: jobList,
        // Income and the shopping list are only known for today.
        incomeThisPeriod: daysFromToday === 0 ? income : undefined,
        incomeSymbol: currencySymbol(currency),
        upcoming: upcomingList
          .map((u) => ({ ...u, daysAway: u.daysAway - daysFromToday }))
          .filter((u) => u.daysAway >= 0),
        shoppingToBuy: daysFromToday === 0 ? toBuy : 0,
      },
    };
  });
}

/** The brief for today and each of the next days, as read on the day. */
export function useDayBriefs(): DayBrief[] | undefined {
  return useBriefInputs(useToday(), BRIEF_DAYS, true)?.map(({ date, input }) => ({ date, brief: buildBrief(input) }));
}

/** The brief for the day or week showing on Today. `from` is the day, or the week's Monday. */
export function useBrief(view: 'day' | 'week', from: Date): Brief | undefined {
  const today = useToday();
  const inputs = useBriefInputs(from, view === 'week' ? 7 : 1);
  if (!inputs) return undefined;
  if (view === 'week') return buildWeekBrief(inputs);
  const isToday = from.getTime() === today.getTime();
  return buildBrief({ ...inputs[0].input, readOnTheDay: isToday });
}

/**
 * Keeps the phone's brief notifications in step with the household's
 * plans and the person's brief settings. Mounted once, in the tabs layout.
 */
export function useBriefNotifications(): void {
  const me = useMyHousehold().data?.me;
  const days = useDayBriefs();
  // Undefined while the sleep windows load, so a brief is never planned into someone's sleep.
  const quiet = useQuietWindows();
  const planned =
    me && days && quiet
      ? muteDuringSleep(
          planBriefNotifications(days, { enabled: me.briefEnabled, morning: me.briefTime, evening: me.eveningBriefTime }, new Date()),
          quiet,
        )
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
