/**
 * The morning brief: one short read about the day ahead. Free gets the
 * essentials; Plus and Pro get the full brief with who is helping whom,
 * income so far, the week's birthdays and the shopping list. The same brief
 * can be read for any other day, or for a whole week. It is personal: what
 * the person does or helps with, and what is for the whole household.
 */
import { sortItems, type Routine } from './family';
import { addDays, startOfDay } from './recurrence';
import type { FeatureTier } from './plans';
import { joinNames, type BriefTask } from './tasks';
import { formatTime } from './time';
import { formatClock, isMine, isOver, timeOnDay, type TimelineItem } from './timeline';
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

/** "4 pm" or "4:30 pm", short enough for a sentence. */
const shortClock = (time: Date) => formatClock(time).replace(':00', '');

/** "Swimming for Mia" for an activity, whose title in the list starts with whose it is. */
function saidTitle(item: TimelineItem, names: Map<string, string>): string {
  const who = item.kind === 'activity' ? names.get(item.memberIds[0]) : undefined;
  return who && item.title.startsWith(`${who}: `) ? `${item.title.slice(who.length + 2)} for ${who}` : item.title;
}

/**
 * The day in a sentence or two, such as "You finish work at 4 pm, then
 * Football training at 4:30 pm. 2 tasks to do." The rest is in the sections.
 */
function daySentence(input: BriefInput, entries: DayEntries): string {
  const full = input.tier !== 'free';
  const onTheDay = input.readOnTheDay ?? true;
  const dayEnd = new Date(input.day.getFullYear(), input.day.getMonth(), input.day.getDate() + 1);
  const shifts = input.myWork.map((w) => ({ start: new Date(w.startsAt), end: new Date(w.endsAt) })).sort((a, b) => a.start.getTime() - b.start.getTime());
  const mine = input.items.filter(
    (i) =>
      i.kind === 'phone' ||
      (i.kind === 'workout' && full) ||
      ((i.kind === 'event' || i.kind === 'activity' || i.kind === 'off') && (isMine(i, input.meId) || (full && i.helperId === input.meId))),
  );
  const timed = mine.filter((i) => !i.allDay && i.start >= input.day && i.start < dayEnd).sort((a, b) => a.start.getTime() - b.start.getTime());
  const said = (item: TimelineItem) => `${saidTitle(item, input.names)} at ${shortClock(item.start)}`;

  let first: string | null = null;
  const named = new Set<TimelineItem>();
  const name = (item: TimelineItem) => {
    named.add(item);
    return said(item);
  };
  if (shifts.length) {
    const start = shifts[0].start;
    const end = shifts.reduce((latest, s) => (s.end > latest ? s.end : latest), shifts[0].end);
    const before = timed.find((i) => i.start < start);
    const after = timed.find((i) => i.start >= end);
    const what = shifts.length === 1 ? 'You work' : `You have ${shifts.length} shifts,`;
    if (before && !after) first = `${name(before)}, then ${shifts.length === 1 ? 'work' : `${shifts.length} shifts`} from ${shortClock(start)} to ${shortClock(end)}`;
    else if (after) first = `You finish work at ${shortClock(end)}, then ${name(after)}`;
    else first = `${what} ${shortClock(start)} to ${shortClock(end)}`;
  } else if (timed.length) {
    first = timed.slice(0, 2).map(name).join(', then ');
  }

  const more: string[] = [];
  const birthday = entries.birthdays[0];
  const others = mine.length - named.size;
  // What there is no room to name is counted, so nobody thinks the day is over after the first sentence.
  if (others) more.push(first ? `${others} more ${others === 1 ? 'plan' : 'plans'}` : mine.length === 1 ? mine[0].title : plural(others, 'plan'));
  if (entries.tasks.length) more.push(`${plural(entries.tasks.length, 'task')} to do`);
  const steps = entries.helping.filter((e) => e.id.startsWith('step:')).length;
  if (steps) more.push(`${plural(steps, 'routine step')} to help with`);
  if (birthday) more.push(`${withoutAge(birthday.text)}${onTheDay ? ' today' : ''}`);
  if (!first && !more.length) {
    const soon = full && onTheDay ? input.upcoming.find((u) => u.daysAway > 0 && u.daysAway <= 7) : undefined;
    return soon ? `A clear day for you. ${soon.title} ${countdown(soon.daysAway).toLowerCase()}.` : 'A clear day for you. Nothing planned yet.';
  }
  return [first, more.length ? joinNames(more) : null].filter((s) => s !== null).map((s) => `${capitalise(s)}.`).join(' ');
}

/** A piece of the greeting. The strong ones stand out, so it can be read at a glance. */
export interface GreetingPart {
  text: string;
  strong?: boolean;
}

/** Shifts with no more than this between them are one stretch of work. */
const SHORT_BREAK_MS = 3 * 3_600_000;

/** "Good morning", by the clock. In the small hours it is only "Hello", because a night shift is neither. */
export function hello(now: Date): string {
  const hour = now.getHours();
  if (hour < 5) return 'Hello';
  return hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
}

/**
 * The rest of today in a sentence, such as "You have 1 shift at 8 am and 3
 * tasks." Counts only what is still to come; names and times are beside it.
 * `ticked` has the ids of today's routine steps that are done.
 */
export function greetingParts(input: BriefInput, now: Date, ticked: ReadonlySet<string> = new Set()): GreetingPart[] {
  const full = input.tier !== 'free';
  const mine = input.items.filter((i) => isMine(i, input.meId) || (full && i.helperId === input.meId));
  const isLeft = (i: TimelineItem) => !isOver(i, now);

  const have: GreetingPart[][] = [];
  const work = mine.filter((i) => i.kind === 'work');
  const shifts = work.filter(isLeft).sort((a, b) => a.start.getTime() - b.start.getTime());
  if (shifts.length) {
    const [first, second] = shifts;
    const onNow = first.start <= now;
    const lastEnd = new Date(Math.max(...shifts.map((s) => (s.end ?? s.start).getTime())));
    const oneStretch = lastEnd <= addDays(startOfDay(now), 1) && shifts.every((s, i) => i === 0 || s.start.getTime() - (shifts[i - 1].end ?? shifts[i - 1].start).getTime() <= SHORT_BREAK_MS);
    // One end time for all of them would read as when the shift that is on now ends.
    const apart = onNow && !!second && !oneStretch;
    const more = shifts.length === 2 ? 'another at' : `${shifts.length - 1} more from`;
    const when = apart
      ? `until ${shortClock(first.end ?? first.start)} and ${more} ${shortClock(second.start)}`
      : onNow
        ? `until ${shortClock(lastEnd)}`
        : `${shifts.length === 1 ? 'at' : 'from'} ${shortClock(first.start)}`;
    const isShift = input.myWork.every((w) => w.kind === 'shift');
    have.push([{ text: `${plural(apart ? 1 : shifts.length, isShift ? 'shift' : 'job')} ${when}`, strong: true }]);
  }
  if (input.tasks.length) have.push([{ text: plural(input.tasks.length, 'task'), strong: true }]);
  const plans = mine.filter((i) => i.kind === 'event' || i.kind === 'activity' || i.kind === 'phone' || (full && i.kind === 'workout'));
  const plansLeft = plans.filter(isLeft);
  if (plansLeft.length) {
    const [only] = plansLeft;
    const when = plansLeft.length === 1 && !only.allDay && only.start > now ? ` at ${shortClock(only.start)}` : '';
    have.push([{ text: `${plural(plansLeft.length, 'plan')}${when}`, strong: true }]);
  }
  const steps = full ? input.routines.flatMap((r) => r.items).filter((s) => s.helperMemberId === input.meId) : [];
  const stepsLeft = steps.filter((s) => !ticked.has(s.id) && (!s.atTime || at(input.day, s.atTime) > now));
  if (stepsLeft.length) have.push([{ text: plural(stepsLeft.length, 'routine step'), strong: true }, { text: ' to help with' }]);

  const parts: GreetingPart[] = [];
  if (have.length) {
    parts.push({ text: 'You have ' });
    have.forEach((words, index) => {
      if (index > 0) parts.push({ text: index === have.length - 1 ? ' and ' : ', ' });
      parts.push(...words);
    });
    parts.push({ text: '.' });
  } else if (work.length || plans.length || steps.length) {
    parts.push({ text: 'That’s everything for today.' });
  } else {
    parts.push({ text: 'A clear day for you.' });
  }
  if (mine.some((i) => i.kind === 'off')) parts.push({ text: ' You’re ' }, { text: 'off work', strong: true }, { text: ' today.' });
  const birthdays = input.items.filter((i) => i.kind === 'birthday').map((i) => (i.memberIds.includes(input.meId) ? 'your birthday' : withoutAge(i.title)));
  if (birthdays.length) parts.push({ text: ' It’s ' }, { text: joinNames(birthdays), strong: true }, { text: '.' });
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

  return { headline: daySentence(input, { work, tasks, phone, workouts, plans, helping, birthdays }), sections };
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

  // "You work Mon to Fri, with 2 tasks and 3 plans."
  const workDays = entries.flatMap((day, index) => (day.work.length ? [index] : []));
  const parts: string[] = [];
  const planCount = phone.count + workouts.count + plans.count;
  if (tasks.count) parts.push(plural(tasks.count, 'task'));
  if (planCount) parts.push(plural(planCount, 'plan'));
  if (helping.lines.length) parts.push(plural(helping.lines.length, 'thing') + ' to help with');
  const firstBirthday = entries.flatMap((day) => day.birthdays)[0];
  if (birthdays.count > 1) parts.push(plural(birthdays.count, 'birthday'));
  else if (firstBirthday) parts.push(withoutAge(firstBirthday.text));

  const working = workDays.length ? `You work ${daysText(workDays, dates).replace(/^Every/, 'every')}` : null;
  const rest = parts.length ? joinNames(parts) : null;
  const headline =
    working && rest ? `${working}, with ${rest}.` : working || rest ? `${capitalise(working ?? rest!)}.` : 'A clear week for you. Nothing planned yet.';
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
