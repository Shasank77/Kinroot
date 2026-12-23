/**
 * The morning brief: one short read about the day ahead. Free gets the
 * essentials; Plus and Pro get the full brief with who is helping whom,
 * income so far, the week's birthdays and the shopping list.
 */
import { sortItems, type Routine } from './family';
import type { FeatureTier } from './plans';
import { formatTime } from './time';
import { formatClock, type TimelineItem } from './timeline';
import { countdown, type UpcomingItem } from './upcoming';
import type { Job, WorkEntry } from './work';

export interface BriefInput {
  tier: FeatureTier;
  meId: string;
  names: Map<string, string>;
  /** The household timeline for this day: events, activities, work and birthdays. */
  items: TimelineItem[];
  /** Routines that run on this day. */
  routines: Routine[];
  /** My own work entries starting this day. */
  myWork: WorkEntry[];
  jobs: Job[];
  /** Plus: estimated income so far this pay period, across jobs. */
  incomeThisPeriod?: number;
  /** Currency symbol for the income, A$ unless given. */
  incomeSymbol?: string;
  upcoming: UpcomingItem[];
  shoppingToBuy: number;
}

export interface BriefSection {
  heading: string;
  lines: string[];
}

export interface Brief {
  headline: string;
  sections: BriefSection[];
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function buildBrief(input: BriefInput): Brief {
  const full = input.tier !== 'free';
  const jobName = new Map(input.jobs.map((j) => [j.id, j.name]));
  const name = (id: string | null | undefined) => (id ? input.names.get(id) ?? 'Someone' : 'Someone');
  const sections: BriefSection[] = [];

  const work = [...input.myWork].sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (work.length) {
    sections.push({
      heading: 'Your work',
      lines: work.map(
        (w) => `${formatClock(new Date(w.startsAt))} to ${formatClock(new Date(w.endsAt))}: ${jobName.get(w.jobId) ?? 'Work'}`,
      ),
    });
  }

  const mine = input.items.filter((i) => i.kind === 'phone');
  if (mine.length) {
    sections.push({
      heading: 'Your calendar',
      lines: mine.map((i) => `${i.allDay ? 'All day' : formatClock(i.start)}: ${i.title}`),
    });
  }

  const family = input.items.filter((i) => i.kind === 'event' || i.kind === 'activity');
  if (family.length) {
    sections.push({
      heading: 'Household today',
      lines: family.map((i) => {
        const time = i.allDay ? 'All day' : formatClock(i.start);
        const helper = full && i.kind === 'activity' && i.helperId ? ` (${name(i.helperId)} helps)` : '';
        return `${time}: ${i.title}${helper}`;
      }),
    });
  }

  // Everything I am the helper for today, from activities and routine steps.
  const helping: string[] = [];
  for (const item of input.items) {
    if (item.kind === 'activity' && item.helperId === input.meId) helping.push(`${formatClock(item.start)}: ${item.title}`);
  }
  for (const routine of input.routines) {
    for (const step of sortItems(routine.items)) {
      if (step.helperMemberId === input.meId) {
        const time = step.atTime ? `${formatTime(step.atTime)}: ` : '';
        helping.push(`${time}${name(routine.memberId)}, ${step.title.toLowerCase()}`);
      }
    }
  }
  if (full && helping.length) sections.push({ heading: 'You are helping with', lines: helping });

  const birthdaysToday = input.items.filter((i) => i.kind === 'birthday');
  const soon = input.upcoming.filter((u) => u.daysAway > 0 && u.daysAway <= 7);
  if (birthdaysToday.length || (full && soon.length)) {
    sections.push({
      heading: full ? 'Birthdays and events this week' : 'Birthdays today',
      lines: [
        ...birthdaysToday.map((b) => `Today: ${b.title}`),
        ...(full ? soon.map((u) => `${countdown(u.daysAway)}: ${u.title}${u.age ? ` (${u.age})` : ''}`) : []),
      ],
    });
  }

  if (full && input.incomeThisPeriod !== undefined) {
    sections.push({
      heading: 'Income so far',
      lines: [`About ${input.incomeSymbol ?? 'A$'}${input.incomeThisPeriod.toFixed(0)} this pay period, before tax.`],
    });
  }

  if (full && input.shoppingToBuy > 0) {
    sections.push({ heading: 'Shopping', lines: [`${plural(input.shoppingToBuy, 'item')} on the list.`] });
  }

  const parts: string[] = [];
  if (work.length) parts.push(plural(work.length, 'work entry', 'work entries'));
  if (mine.length) parts.push(plural(mine.length, 'calendar event'));
  if (family.length) parts.push(plural(family.length, 'household plan'));
  if (full && helping.length) parts.push(`helping with ${helping.length}`);
  if (birthdaysToday.length) parts.push(`${birthdaysToday[0].title.replace(/ \(\d+\)$/, '')} today`);
  else if (full && soon[0]) parts.push(`${soon[0].title} ${countdown(soon[0].daysAway).toLowerCase()}`);

  const headline = parts.length ? capitalise(parts.join(', ')) : 'A clear day. Nothing planned yet.';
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
