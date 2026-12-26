import { useEffect } from 'react';

import { buildBrief, buildWeekBrief, greetingParts, planBriefNotifications, type Brief, type BriefInput, type DayBrief, type GreetingPart } from '@/domain/brief';
import { routinesForDay } from '@/domain/family';
import { muteDuringSleep } from '@/domain/health';
import { periodIncome } from '@/domain/pay';
import { PLANS } from '@/domain/plans';
import { addDays } from '@/domain/recurrence';
import { tasksForBrief } from '@/domain/tasks';
import { groupByDay } from '@/domain/timeline';
import { payPeriodFor, workedOnly } from '@/domain/work';
import { currencySymbol } from '@/domain/moneySettings';
import { scheduleBriefNotifications } from '@/lib/notifications';
import { useNow, useToday } from '@/lib/useNow';

import { useQuietWindows } from './health';
import {
  useAllJobs,
  useIncome,
  useJobs,
  useMoney,
  useMyHousehold,
  useMyPlan,
  usePeople,
  useRoutineChecks,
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
 * offline and needs no server job. `days` is undefined while the data loads,
 * and `error` says why when it can't.
 * `readEachDay` is for briefs read on their own day, like the phone's; late
 * and undated tasks go on each of those, and otherwise only on today.
 */
function useBriefInputs(from: Date, days: number, readEachDay = false): { days?: { date: Date; input: BriefInput }[]; error?: unknown } {
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const plan = useMyPlan().data ?? 'free';
  const people = usePeople();
  const isAdult = me?.kind === 'adult';

  const today = useToday();
  const to = addDays(from, days);

  const timeline = useTimeline(from, to);
  const routineQuery = useRoutines();
  const routines = routineQuery.data;
  const tasks = useTasks();
  // The rest of the brief still shows if tasks can't be loaded.
  const taskList = tasks.data ?? (tasks.isError ? [] : undefined);
  const jobs = useAllJobs();
  const activeJobs = useJobs().data;
  const jobList = isAdult ? jobs.data : [];

  // Work for whole pay periods, so income so far and planned add up to the total on Work.
  const { currency } = useMoney();
  const periods = (jobList ?? []).map((job) => ({ job, period: payPeriodFor(today, job.payCycle, job.payCycleAnchor) }));
  const workFrom = new Date(Math.min(from.getTime(), ...periods.map((p) => p.period.start.getTime())));
  const workTo = new Date(Math.max(to.getTime(), ...periods.map((p) => p.period.end.getTime())));
  const work = useWorkEntries(workFrom, workTo);
  const workList = isAdult ? work.data : [];

  const tier = PLANS[plan].tier;
  const { pays } = useIncome(isAdult && tier !== 'free' ? work.data : undefined, workFrom, workTo);
  const upcomingQuery = useUpcoming();
  const upcomingList = upcomingQuery.data;
  const shopping = useShoppingList();

  if (!me || !people || !timeline.items || !routines || !taskList || !jobList || !workList || !upcomingList) {
    return { error: timeline.error ?? routineQuery.error ?? upcomingQuery.error ?? (isAdult ? (jobs.error ?? work.error) : null) };
  }

  const now = new Date();
  let income: { soFar: number; planned: number } | undefined;
  if (tier !== 'free' && isAdult && pays && activeJobs) {
    income = { soFar: 0, planned: 0 };
    for (const { job, period } of periods) {
      const part = periodIncome(pays.filter((p) => p.jobId === job.id), workList, period, now);
      income.soFar += part.soFar;
      income.planned += part.planned;
    }
    // Someone whose jobs are all archived, with nothing earned, has no income line.
    if (activeJobs.length === 0 && income.soFar === 0 && income.planned === 0) income = undefined;
  }

  const names = new Map(people.map((p) => [p.id, p.name]));
  const toBuy = (shopping.data ?? []).filter((i) => !i.checkedAt).length;

  const inputs = groupByDay(timeline.items, from, days).map((day) => {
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
        myWork: workedOnly(workList).filter((w) => {
          const start = new Date(w.startsAt);
          return start >= day.date && start < dayEnd;
        }),
        jobs: jobList,
        // Income and the shopping list are only known for today.
        incomeThisPeriod: daysFromToday === 0 ? income?.soFar : undefined,
        incomePlanned: daysFromToday === 0 ? income?.planned : undefined,
        incomeSymbol: currencySymbol(currency),
        upcoming: upcomingList
          .map((u) => ({ ...u, daysAway: u.daysAway - daysFromToday }))
          .filter((u) => u.daysAway >= 0),
        shoppingToBuy: daysFromToday === 0 ? toBuy : 0,
      },
    };
  });
  return { days: inputs };
}

/** The brief for today and each of the next days, as read on the day. */
export function useDayBriefs(): DayBrief[] | undefined {
  return useBriefInputs(useToday(), BRIEF_DAYS, true).days?.map(({ date, input }) => ({ date, brief: buildBrief(input) }));
}

/** The brief for the day or week showing on Today, or why it can't be read. `from` is the day, or the week's Monday. */
export function useBrief(view: 'day' | 'week', from: Date): { brief?: Brief; error?: unknown } {
  const today = useToday();
  const { days: inputs, error } = useBriefInputs(from, view === 'week' ? 7 : 1);
  if (!inputs) return { error };
  if (view === 'week') return { brief: buildWeekBrief(inputs) };
  const isToday = from.getTime() === today.getTime();
  return { brief: buildBrief({ ...inputs[0].input, readOnTheDay: isToday }) };
}

/** Today's brief for the top of the Today tab: the greeting that counts what is still to come, and the full brief under it. */
export function useTodaysBrief(): { brief?: Brief; greeting?: GreetingPart[]; error?: unknown } {
  const now = useNow();
  const today = useToday();
  const { days, error } = useBriefInputs(today, 1);
  const checks = useRoutineChecks(today).data ?? [];
  if (!days) return { error };
  return { brief: buildBrief(days[0].input), greeting: greetingParts(days[0].input, now, new Set(checks.map((c) => c.routineItemId))) };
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
