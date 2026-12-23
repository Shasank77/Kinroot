/** What the signed-in person has next: a shift or an activity, with a countdown. */
import { formatClock, formatDayLabel, type TimelineItem } from './timeline';
import type { Job, WorkEntry, WorkEntryKind } from './work';

export interface NextUpItem {
  key: string;
  kind: 'work' | 'activity';
  /** How to name it in a sentence: "shift", "site visit", "activity". */
  noun: string;
  title: string;
  start: Date;
  end: Date | null;
  colour: string;
  workId?: string;
  eventId?: string;
  activityId?: string;
}

export interface NextUp {
  /** Work under way right now. */
  current: NextUpItem | null;
  /** The next thing to start, work or not. */
  next: NextUpItem | null;
  /** The next work to start, when something else comes first. */
  nextWork: NextUpItem | null;
}

const WORK_NOUNS: Record<WorkEntryKind, string> = {
  shift: 'shift',
  site_visit: 'site visit',
  client_hours: 'client work',
};

const NEUTRAL = '#64748B';
const MINUTE = 60_000;

/**
 * Picks from the person's own work and the timeline items that involve
 * them. Other people's plans, all-day items and birthdays have no start
 * time to count down to, or are not theirs, so they are left out.
 */
export function nextUp(
  now: Date,
  data: { meId: string; work: WorkEntry[]; jobs: Pick<Job, 'id' | 'name' | 'colour'>[]; items: TimelineItem[] },
): NextUp {
  const jobs = new Map(data.jobs.map((j) => [j.id, j]));
  const byStart = (a: NextUpItem, b: NextUpItem) => a.start.getTime() - b.start.getTime();

  const work = data.work
    .filter((w) => w.status === 'planned')
    .map((w): NextUpItem => {
      const job = jobs.get(w.jobId);
      return {
        key: `work:${w.id}`,
        kind: 'work',
        noun: WORK_NOUNS[w.kind],
        title: job?.name ?? 'Archived job',
        start: new Date(w.startsAt),
        end: new Date(w.endsAt),
        colour: job?.colour ?? NEUTRAL,
        workId: w.id,
      };
    })
    .sort(byStart);

  const activities = data.items
    .filter((i) => !i.allDay && (i.kind === 'event' || i.kind === 'activity' || i.kind === 'phone') && isMine(i, data.meId))
    .map((i): NextUpItem => ({
      key: i.key,
      kind: 'activity',
      noun: 'activity',
      title: i.title,
      start: i.start,
      end: i.end,
      colour: i.colour,
      eventId: i.eventId,
      activityId: i.activityId,
    }));

  const nextWork = work.find((w) => w.start > now) ?? null;
  // Work is listed first, so it wins when both start at the same time.
  const next = [...work, ...activities].filter((i) => i.start > now).sort(byStart)[0] ?? null;
  return {
    current: work.find((w) => w.start <= now && w.end !== null && w.end > now) ?? null,
    next,
    nextWork: next?.kind === 'work' ? null : nextWork,
  };
}

/** An event with nobody picked is for the whole household. */
function isMine(item: TimelineItem, meId: string): boolean {
  return item.memberIds.includes(meId) || (item.kind === 'event' && item.memberIds.length === 0);
}

/** Time left in words: "13 hours", "1 hour 5 min", "2 days 3 hours". Part minutes round up. */
export function formatTimeLeft(until: Date, now: Date): string {
  const minutes = Math.max(0, Math.ceil((until.getTime() - now.getTime()) / MINUTE));
  if (minutes === 0) return 'now';
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;
  const parts = days
    ? [count(days, 'day'), hours ? count(hours, 'hour') : null]
    : [hours ? count(hours, 'hour') : null, mins ? `${mins} min` : null];
  return parts.filter(Boolean).join(' ');
}

/** "Tomorrow, 7:00 am to 3:00 pm". */
export function formatWhen(item: Pick<NextUpItem, 'start' | 'end'>, now: Date): string {
  const end = item.end ? ` to ${formatClock(item.end)}` : '';
  return `${formatDayLabel(item.start, now)}, ${formatClock(item.start)}${end}`;
}

function count(n: number, unit: string): string {
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
}
