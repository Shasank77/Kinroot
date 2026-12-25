/**
 * The morning brief: one short read about the day ahead. Free gets the
 * essentials; Plus and Pro get the full brief with who is helping whom,
 * income so far, the week's birthdays and the shopping list. The same brief
 * can be read for any other day, or for a whole week. It is personal: what
 * the person does or helps with, and what is for the whole household.
 */
import { sortItems, type Routine } from './family';
import type { FeatureTier } from './plans';
import { joinNames, type BriefTask } from './tasks';
import { formatTime } from './time';
import { formatClock, isMine, timeOnDay, type TimelineItem } from './timeline';
import { countdown, type UpcomingItem } from './upcoming';
import type { Job, WorkEntry } from './work';

export interface BriefInput {
  tier: FeatureTier;
  meId: string;
  names: Map<string, string>;
  /** The day this is about. */
  day: Date;
  /** The household timeline for this day: events, activities, work and birthdays. */
  items: TimelineItem[];
  /** Routines that run on this day. */
  routines: Routine[];
  /** My open tasks to show on this day (see tasksForBrief). */
  tasks: BriefTask[];
  /** My own work entries starting this day. */
  myWork: WorkEntry[];
  jobs: Job[];
  /** Plus: estimated income so far this pay period, across jobs. */
  incomeThisPeriod?: number;
  /** Plus: estimated income from work still to come this pay period. */
  incomePlanned?: number;
  /** Currency symbol for the income, A$ unless given. */
  incomeSymbol?: string;
  upcoming: UpcomingItem[];
  shoppingToBuy: number;
  /** False when looking at another day from today, so nothing says "today" or counts down. */
  readOnTheDay?: boolean;
}

export interface BriefSection {
  heading: BriefHeading;
  lines: string[];
}

const HEADINGS = {
  work: 'Your work',
  tasks: 'Your tasks',
  calendar: 'Your calendar',
  workouts: 'Your workouts',
  plans: 'Your plans',
  helping: 'You are helping with',
  birthdays: 'Birthdays',
  birthdaysToday: 'Birthdays today',
  birthdaysSoon: 'Birthdays and events this week',
  income: 'Income so far',
  shopping: 'Shopping',
} as const;

export type BriefHeading = (typeof HEADINGS)[keyof typeof HEADINGS];

/** What needs doing first; the rest of the day is on the timeline under the brief. */
const SHORT_ORDER: BriefHeading[] = [HEADINGS.tasks, HEADINGS.helping, HEADINGS.birthdays, HEADINGS.birthdaysToday, HEADINGS.birthdaysSoon];

/**
 * The brief cut down to a few lines: tasks, then who to help, then
 * birthdays. With none of those, it has some of whatever the day holds.
 * A week keeps some of every kind, so a run of shifts can't push out the
 * other plans.
 */
export function shortenBrief(brief: Brief, view: 'day' | 'week' = 'day'): { sections: BriefSection[]; hidden: number } {
  const maxLines = view === 'week' ? 8 : 4;
  const total = brief.sections.reduce((sum, s) => sum + s.lines.length, 0);
  if (total <= maxLines) return { sections: brief.sections, hidden: 0 };
  const urgent = SHORT_ORDER.flatMap((heading) => brief.sections.filter((s) => s.heading === heading));
  if (view === 'day' && urgent.length) return cut(urgent, total, fillInOrder(urgent, maxLines));
  const all = [...urgent, ...brief.sections.filter((s) => !urgent.includes(s))];
  return cut(all, total, shareOut(all, maxLines));
}

function cut(from: BriefSection[], total: number, counts: number[]): { sections: BriefSection[]; hidden: number } {
  const sections = from.map((s, i) => ({ heading: s.heading, lines: s.lines.slice(0, counts[i]) })).filter((s) => s.lines.length > 0);
  return { sections, hidden: total - counts.reduce((sum, n) => sum + n, 0) };
}

/** How many lines each section gets when the first ones take all they need. */
function fillInOrder(sections: BriefSection[], maxLines: number): number[] {
  let left = maxLines;
  return sections.map((s) => {
    const count = Math.min(left, s.lines.length);
    left -= count;
    return count;
  });
}

/** How many lines each section gets when they take turns, one line at a time. */
function shareOut(sections: BriefSection[], maxLines: number): number[] {
  const counts = sections.map(() => 0);
  let left = Math.min(maxLines, sections.reduce((sum, s) => sum + s.lines.length, 0));
  while (left > 0) {
    sections.forEach((s, i) => {
      if (left === 0 || counts[i] === s.lines.length) return;
      counts[i] += 1;
      left -= 1;
    });
  }
  return counts;
}

export interface Brief {
  headline: string;
  sections: BriefSection[];
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** One line of the brief, with its time apart so the week brief can put the days in front. */
interface Entry {
  /** The same plan on a second day has the same id, so it counts once. */
  id: string;
  time: string | null;
  text: string;
  allDay: boolean;
}

interface DayEntries {
  work: Entry[];
  tasks: Entry[];
  phone: Entry[];
  workouts: Entry[];
  plans: Entry[];
  helping: Entry[];
  birthdays: Entry[];
}

function dayEntries(input: BriefInput): DayEntries {
  const full = input.tier !== 'free';
  const jobName = new Map(input.jobs.map((j) => [j.id, j.name]));
  const name = (id: string | null | undefined) => (id ? input.names.get(id) ?? 'Someone' : 'Someone');
  const entry = (item: TimelineItem, text = item.title): Entry => ({
    id: item.key,
    time: timeOnDay(item, input.day).time,
    text,
    allDay: item.allDay,
  });

  const work = [...input.myWork]
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    .map((w) => ({
      id: w.id,
      time: `${formatClock(new Date(w.startsAt))} to ${formatClock(new Date(w.endsAt))}`,
      text: jobName.get(w.jobId) ?? 'Work',
      allDay: false,
    }));

  const tasks = input.tasks.map((task) => {
    const others = task.memberIds.filter((id) => id !== input.meId && input.names.has(id)).map((id) => name(id));
    const notes = [task.late ? 'late' : task.dueOn ? null : 'any time', others.length ? `with ${joinNames(others)}` : null].filter(Boolean);
    return {
      id: `task:${task.id}`,
      time: task.dueTime && !task.late ? formatTime(task.dueTime) : null,
      text: `${task.title}${notes.length ? ` (${notes.join(', ')})` : ''}`,
      allDay: false,
    };
  });

  // Everything I am the helper for, from activities and routine steps.
  const helping: Entry[] = [];
  for (const item of input.items) {
    if (item.kind === 'activity' && item.helperId === input.meId) helping.push(entry(item));
  }
  for (const routine of input.routines) {
    for (const step of sortItems(routine.items)) {
      if (step.helperMemberId === input.meId) {
        helping.push({
          id: `step:${step.id}`,
          time: step.atTime ? formatTime(step.atTime) : null,
          text: `${name(routine.memberId)}: ${step.title}`,
          allDay: false,
        });
      }
    }
  }

  return {
    work,
    tasks,
    phone: input.items.filter((i) => i.kind === 'phone').map((i) => entry(i)),
    workouts: full ? input.items.filter((i) => i.kind === 'workout').map((i) => entry(i)) : [],
    // Mine and the whole household's. Other people's plans are only in the list under the brief.
    plans: input.items
      .filter((i) => (i.kind === 'event' || i.kind === 'activity' || i.kind === 'off') && isMine(i, input.meId))
      // The full brief has these under "You are helping with".
      .filter((i) => !(full && i.kind === 'activity' && i.helperId === input.meId))
      .map((i) => entry(i, full && i.kind === 'activity' && i.helperId ? `${i.title} (${name(i.helperId)} helps)` : i.title)),
    helping: full ? helping : [],
    birthdays: input.items.filter((i) => i.kind === 'birthday').map((i) => entry(i)),
  };
}

const dayLine = (e: Entry) => (e.time ? `${e.time}: ${e.text}` : e.text);

function countParts(work: number, tasks: number, phone: number, plans: number): string[] {
  const parts: string[] = [];
  if (work) parts.push(plural(work, 'work entry', 'work entries'));
  if (tasks) parts.push(plural(tasks, 'task'));
  if (phone) parts.push(plural(phone, 'calendar event'));
  if (plans) parts.push(plural(plans, 'plan'));
  return parts;
}

/** Income so far and the shopping list, which are only known for now. */
function extraSections(input: Pick<BriefInput, 'tier' | 'incomeThisPeriod' | 'incomePlanned' | 'incomeSymbol' | 'shoppingToBuy'>): BriefSection[] {
  if (input.tier === 'free') return [];
  const sections: BriefSection[] = [];
  if (input.incomeThisPeriod !== undefined) {
    const money = (amount: number) => `${input.incomeSymbol ?? 'A$'}${amount.toFixed(0)}`;
    const planned = Math.round(input.incomePlanned ?? 0) > 0 ? ` (${money(input.incomePlanned!)} more planned)` : '';
    sections.push({
      heading: HEADINGS.income,
      lines: [`About ${money(input.incomeThisPeriod)}${planned} this pay period, before tax.`],
    });
  }
  if (input.shoppingToBuy > 0) {
    sections.push({ heading: HEADINGS.shopping, lines: [`${plural(input.shoppingToBuy, 'item')} on the list.`] });
  }
  return sections;
}

export function buildBrief(input: BriefInput): Brief {
  const full = input.tier !== 'free';
  const onTheDay = input.readOnTheDay ?? true;
  const { work, tasks, phone, workouts, plans, helping, birthdays } = dayEntries(input);
  const sections: BriefSection[] = [];

  if (work.length) sections.push({ heading: HEADINGS.work, lines: work.map(dayLine) });
  if (tasks.length) sections.push({ heading: HEADINGS.tasks, lines: tasks.map(dayLine) });
  if (phone.length) sections.push({ heading: HEADINGS.calendar, lines: phone.map(dayLine) });
  if (workouts.length) sections.push({ heading: HEADINGS.workouts, lines: workouts.map(dayLine) });
  if (plans.length) sections.push({ heading: HEADINGS.plans, lines: plans.map(dayLine) });
  if (helping.length) sections.push({ heading: HEADINGS.helping, lines: helping.map(dayLine) });

  const soon = full && onTheDay ? input.upcoming.filter((u) => u.daysAway > 0 && u.daysAway <= 7) : [];
  if (birthdays.length || soon.length) {
    sections.push({
      heading: !onTheDay ? HEADINGS.birthdays : full ? HEADINGS.birthdaysSoon : HEADINGS.birthdaysToday,
      lines: [
        ...birthdays.map((b) => (onTheDay ? `Today: ${b.text}` : b.text)),
        ...soon.map((u) => `${countdown(u.daysAway)}: ${u.title}${u.age ? ` (${u.age})` : ''}`),
      ],
    });
  }
  sections.push(...extraSections(input));

  const parts = countParts(work.length, tasks.length, phone.length, plans.length);
  if (workouts.length) parts.push(plural(workouts.length, 'workout'));
  if (helping.length) parts.push(`helping with ${helping.length}`);
  if (birthdays.length) parts.push(`${withoutAge(birthdays[0].text)}${onTheDay ? ' today' : ''}`);
  else if (soon[0]) parts.push(`${soon[0].title} ${countdown(soon[0].daysAway).toLowerCase()}`);

  const headline = parts.length ? capitalise(parts.join(', ')) : 'A clear day for you. Nothing planned yet.';
  return { headline, sections };
}

function withoutAge(title: string): string {
  return title.replace(/ \(\d+\)$/, '');
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** "Every day", "Mon to Fri" or "Mon, Wed", from positions in the week. */
function daysText(indexes: number[], dates: Date[]): string {
  const label = (i: number) => DAY_NAMES[dates[i].getDay()];
  if (indexes.length === dates.length && dates.length === 7) return 'Every day';
  const last = indexes[indexes.length - 1];
  if (indexes.length > 2 && last - indexes[0] === indexes.length - 1) return `${label(indexes[0])} to ${label(last)}`;
  return indexes.map(label).join(', ');
}

/**
 * The brief for a week, from the brief data of each of its days in order.
 * Something that happens the same way on several days takes one line.
 */
export function buildWeekBrief(days: { date: Date; input: BriefInput }[]): Brief {
  const dates = days.map((d) => d.date);
  const entries = days.map((d) => dayEntries(d.input));

  const collect = (key: keyof DayEntries) => {
    const seen = new Set<string>();
    const lines = new Map<string, { entry: Entry; on: number[] }>();
    entries.forEach((day, index) => {
      for (const e of day[key]) {
        // Something that runs past midnight is listed on the day it starts.
        // Routine steps keep the same id each day, so they are never skipped.
        if (seen.has(e.id) && !e.allDay && key !== 'helping') continue;
        seen.add(e.id);
        const line = dayLine(e);
        const known = lines.get(line);
        if (!known) lines.set(line, { entry: e, on: [index] });
        else if (!known.on.includes(index)) known.on.push(index);
      }
    });
    return {
      count: seen.size,
      lines: [...lines.values()].map(({ entry: e, on }) => {
        const when = daysText(on, dates);
        if (key === 'birthdays' || !e.time) return `${when}: ${e.text}`;
        return `${when}, ${e.time.replace(/^(All|Until)/, (word) => word.toLowerCase())}: ${e.text}`;
      }),
    };
  };

  const work = collect('work');
  const tasks = collect('tasks');
  const phone = collect('phone');
  const workouts = collect('workouts');
  const plans = collect('plans');
  const helping = collect('helping');
  const birthdays = collect('birthdays');

  const sections: BriefSection[] = [
    { heading: HEADINGS.work, lines: work.lines },
    { heading: HEADINGS.tasks, lines: tasks.lines },
    { heading: HEADINGS.calendar, lines: phone.lines },
    { heading: HEADINGS.workouts, lines: workouts.lines },
    { heading: HEADINGS.plans, lines: plans.lines },
    { heading: HEADINGS.helping, lines: helping.lines },
    { heading: HEADINGS.birthdays, lines: birthdays.lines },
    ...days.flatMap((d) => extraSections(d.input)),
  ].filter((section) => section.lines.length > 0);

  const parts = countParts(work.count, tasks.count, phone.count, plans.count);
  if (workouts.count) parts.push(plural(workouts.count, 'workout'));
  if (helping.lines.length) parts.push(`helping with ${helping.lines.length}`);
  const firstBirthday = entries.flatMap((day) => day.birthdays)[0];
  if (birthdays.count > 1) parts.push(plural(birthdays.count, 'birthday'));
  else if (firstBirthday) parts.push(withoutAge(firstBirthday.text));

  const headline = parts.length ? capitalise(parts.join(', ')) : 'A clear week for you. Nothing planned yet.';
  return { headline, sections };
}

function capitalise(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export interface DayBrief {
  date: Date; // start of the day
  brief: Brief;
}

export interface PlannedNotification {
  identifier: string;
  at: Date;
  title: string;
  body: string;
  /** The screen a tap opens; Today unless given. */
  url?: string;
}

export const BRIEF_NOTIFICATION_PREFIX = 'kinroot-brief-';

function at(day: Date, hhmm: string): Date {
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

function dateKey(day: Date): string {
  return `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}

/**
 * The phone notifications for the coming days: the morning brief on each
 * day at the person's brief time, and, if they set one, an evening look at
 * the next day. Times already gone are left out.
 */
export function planBriefNotifications(
  days: DayBrief[],
  settings: { enabled: boolean; morning: string; evening: string | null },
  now: Date,
): PlannedNotification[] {
  if (!settings.enabled) return [];
  const planned: PlannedNotification[] = [];
  days.forEach((day, index) => {
    const morning = at(day.date, settings.morning);
    if (morning > now) {
      planned.push({
        identifier: `${BRIEF_NOTIFICATION_PREFIX}morning-${dateKey(day.date)}`,
        at: morning,
        title: 'Your morning brief',
        body: day.brief.headline,
      });
    }
    const next = days[index + 1];
    if (settings.evening && next) {
      const evening = at(day.date, settings.evening);
      if (evening > now) {
        planned.push({
          identifier: `${BRIEF_NOTIFICATION_PREFIX}evening-${dateKey(day.date)}`,
          at: evening,
          title: 'Tomorrow',
          body: next.brief.headline,
        });
      }
    }
  });
  return planned.sort((a, b) => a.at.getTime() - b.at.getTime());
}
