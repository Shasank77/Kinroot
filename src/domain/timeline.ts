/**
 * The household timeline: Kinroot calendar events, work times and
 * birthdays for a day or a week, in time order.
 */
import type { Activity } from './family';
import { addDays, occurrences, parseRule, startOfDay } from './recurrence';
import type { ReminderSetting } from './reminders';

export type EventType = 'event' | 'birthday' | 'gathering' | 'school';

export interface CalendarEvent {
  id: string;
  householdId: string;
  title: string;
  place?: string | null;
  type: EventType;
  startsAt: string; // ISO
  endsAt: string | null;
  allDay: boolean;
  repeatRule: string | null;
  memberIds: string[];
  remindDaysBefore: number;
  /** Things to tick off for it each time, such as what to pack. */
  steps?: string[];
  /** Where everyone on it starts with reminders. Empty follows the usual rule (sharedReminder). */
  reminder?: ReminderSetting | null;
  /** When it was last changed, as the server wrote it. */
  updatedAt?: string;
}

export interface BusyBlock {
  memberId: string;
  startsAt: string;
  endsAt: string;
  colour: string;
}

export interface TimelineMember {
  id: string;
  name: string;
  colour: string;
  birthday: string | null; // YYYY-MM-DD
}

export interface TimelineItem {
  key: string;
  kind: 'event' | 'work' | 'birthday' | 'activity' | 'phone' | 'workout' | 'task' | 'routine' | 'off';
  title: string;
  start: Date;
  end: Date | null;
  allDay: boolean;
  memberIds: string[];
  colour: string;
  /** Where an event or activity is. */
  place?: string;
  eventId?: string;
  activityId?: string;
  /** The person's own workout, never shown to anyone else. */
  workoutId?: string;
  taskId?: string;
  /** Someone's day off or holiday. */
  timeOffId?: string;
  /** A task someone has finished. */
  done?: boolean;
  /** A task only this person sees. */
  isPrivate?: boolean;
  /** A task that was due before today. */
  late?: boolean;
  routineId?: string;
  /** How many steps a routine has. */
  steps?: number;
  /** What to tick off for an event or activity. */
  checklist?: string[];
  /** Who helps, for kids' activities. */
  helperId?: string | null;
  /** The phone calendar a phone event came from. */
  source?: string;
  /** Set for events and activities that happen more than once. */
  repeats?: boolean;
  reminder?: ReminderSetting | null;
}

const NEUTRAL = '#64748B';
const DAY_MS = 86_400_000;

/**
 * All-day events are saved as midnight UTC on their date, and older ones as
 * midnight where they were made. Both are within half a day or so of that
 * date's UTC midnight, which is enough to tell the date in any time zone.
 */
const ALL_DAY_SLACK_MS = 13.5 * 3_600_000;

/** When an event starts. An all-day event starts on its own date wherever the person is. */
export function eventStart(event: Pick<CalendarEvent, 'startsAt' | 'allDay'>): Date {
  const start = new Date(event.startsAt);
  if (!event.allDay) return start;
  const day = new Date(start.getTime() + ALL_DAY_SLACK_MS);
  return new Date(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate());
}

/** How the start of an all-day event on this local date is saved. */
export function allDayStart(day: Date): string {
  return new Date(Date.UTC(day.getFullYear(), day.getMonth(), day.getDate())).toISOString();
}

export function buildTimeline(
  from: Date,
  to: Date,
  data: { events: CalendarEvent[]; busy: BusyBlock[]; members: TimelineMember[]; activities?: Activity[] },
): TimelineItem[] {
  const byId = new Map(data.members.map((m) => [m.id, m]));
  const colourFor = (ids: string[]) => (ids.length === 1 ? byId.get(ids[0])?.colour ?? NEUTRAL : NEUTRAL);
  const items: TimelineItem[] = [];

  for (const event of data.events) {
    const start = eventStart(event);
    const end = event.endsAt ? new Date(event.endsAt) : null;
    const duration = event.allDay ? Math.max(DAY_MS, end ? end.getTime() - start.getTime() : 0) : end ? end.getTime() - start.getTime() : 0;
    for (const when of occurrences(start, duration, parseRule(event.repeatRule), from, to)) {
      items.push({
        key: `event:${event.id}:${when.getTime()}`,
        kind: 'event',
        title: event.title,
        start: when,
        end: event.allDay ? null : end ? new Date(when.getTime() + duration) : null,
        allDay: event.allDay,
        memberIds: event.memberIds,
        colour: colourFor(event.memberIds),
        eventId: event.id,
        ...(event.place ? { place: event.place } : {}),
        ...(event.steps?.length ? { checklist: event.steps } : {}),
        ...(event.repeatRule ? { repeats: true } : {}),
        ...(event.reminder ? { reminder: event.reminder } : {}),
      });
    }
  }

  for (const activity of data.activities ?? []) {
    const start = new Date(activity.startsAt);
    const end = activity.endsAt ? new Date(activity.endsAt) : null;
    const duration = end ? end.getTime() - start.getTime() : 0;
    const who = byId.get(activity.memberId);
    for (const when of occurrences(start, duration, parseRule(activity.repeatRule), from, to)) {
      items.push({
        key: `activity:${activity.id}:${when.getTime()}`,
        kind: 'activity',
        title: who ? `${who.name}: ${activity.title}` : activity.title,
        start: when,
        end: end ? new Date(when.getTime() + duration) : null,
        allDay: false,
        memberIds: activity.helperMemberId ? [activity.memberId, activity.helperMemberId] : [activity.memberId],
        colour: who?.colour ?? NEUTRAL,
        activityId: activity.id,
        ...(activity.place ? { place: activity.place } : {}),
        ...(activity.steps?.length ? { checklist: activity.steps } : {}),
        ...(activity.repeatRule ? { repeats: true } : {}),
        ...(activity.reminder ? { reminder: activity.reminder } : {}),
        helperId: activity.helperMemberId,
      });
    }
  }

  for (const block of data.busy) {
    const start = new Date(block.startsAt);
    const end = new Date(block.endsAt);
    if (start >= to || end <= from) continue;
    const name = byId.get(block.memberId)?.name;
    items.push({
      key: `work:${block.memberId}:${start.getTime()}`,
      kind: 'work',
      title: name ? `${name} at work` : 'At work',
      start,
      end,
      allDay: false,
      memberIds: [block.memberId],
      colour: block.colour,
    });
  }

  for (const member of data.members) {
    if (!member.birthday) continue;
    const [y, m, d] = member.birthday.split('-').map(Number);
    for (const when of occurrences(new Date(y, m - 1, d), DAY_MS, parseRule('FREQ=YEARLY'), from, to)) {
      const age = when.getFullYear() - y;
      items.push({
        key: `birthday:${member.id}:${when.getFullYear()}`,
        kind: 'birthday',
        title: age > 0 ? `${member.name}’s birthday (${age})` : `${member.name}’s birthday`,
        start: when,
        end: null,
        allDay: true,
        memberIds: [member.id],
        colour: member.colour,
      });
    }
  }

  return sortTimeline(items);
}

/** All-day items first, then by start time, then by title. */
export function sortTimeline(items: TimelineItem[]): TimelineItem[] {
  return items.sort(
    (a, b) => Number(b.allDay) - Number(a.allDay) || a.start.getTime() - b.start.getTime() || a.title.localeCompare(b.title),
  );
}

/** Keeps items for one person, or everything when no one is picked. Events for the whole household are everyone's. */
export function filterByMember(items: TimelineItem[], memberId: string | null): TimelineItem[] {
  return memberId ? items.filter((item) => isMine(item, memberId)) : items;
}

/** Involves this person. An event with nobody picked is for the whole household. */
export function isMine(item: Pick<TimelineItem, 'kind' | 'memberIds'>, meId: string): boolean {
  return item.memberIds.includes(meId) || (item.kind === 'event' && item.memberIds.length === 0);
}

export interface TimelineDay {
  date: Date;
  items: TimelineItem[];
}

/** Splits items into days; an item that spans days shows on each day it touches. */
export function groupByDay(items: TimelineItem[], from: Date, days: number): TimelineDay[] {
  const result: TimelineDay[] = [];
  for (let i = 0; i < days; i += 1) {
    const dayStart = addDays(startOfDay(from), i);
    const dayEnd = addDays(dayStart, 1);
    result.push({
      date: dayStart,
      items: items.filter((item) => {
        const end = item.end ?? (item.allDay ? addDays(item.start, 1) : new Date(item.start.getTime() + 1));
        return item.start < dayEnd && end > dayStart;
      }),
    });
  }
  return result;
}

/** Finished by now. A task or routine nobody has ticked is still to do, however late. */
export function isOver(item: Pick<TimelineItem, 'kind' | 'start' | 'end' | 'allDay' | 'done'>, now: Date): boolean {
  if (item.kind === 'routine' || (item.kind === 'task' && !item.done)) return false;
  const end = item.end ?? (item.allDay ? addDays(startOfDay(item.start), 1) : item.start);
  return end <= now;
}

/** How long a plan runs on one day, in minutes, and how much of that has passed, from 0 to 1. */
export function planProgress(item: Pick<TimelineItem, 'kind' | 'start' | 'end' | 'allDay' | 'done'>, day: Date, now: Date): { minutes: number; passed: number } {
  const over = isOver(item, now);
  if (item.allDay || !item.end) return { minutes: 0, passed: over ? 1 : 0 };
  const dayStart = startOfDay(day);
  const from = Math.max(item.start.getTime(), dayStart.getTime());
  const to = Math.min(item.end.getTime(), addDays(dayStart, 1).getTime());
  const length = Math.max(0, to - from);
  const passed = over ? 1 : isOver({ ...item, kind: 'event' }, now) || !length ? 0 : Math.min(1, Math.max(0, (now.getTime() - from) / length));
  return { minutes: length / 60_000, passed };
}

/** On right now, with an end to wait for. */
export function isOn(item: Pick<TimelineItem, 'start' | 'end' | 'allDay'>, now: Date): boolean {
  return !item.allDay && !!item.end && item.start <= now && item.end > now;
}

/** Which item of today's list the "Now" line goes above, or the list's length for the end. Null when the day has no times. */
export function nowLineAt(items: Pick<TimelineItem, 'start' | 'allDay'>[], day: Date, now: Date): number | null {
  if (startOfDay(day).getTime() !== startOfDay(now).getTime() || items.every((i) => i.allDay)) return null;
  const next = items.findIndex((i) => !i.allDay && i.start > now);
  return next === -1 ? items.length : next;
}

export function formatClock(date: Date): string {
  const h = date.getHours();
  const m = date.getMinutes();
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}

/**
 * The time to show for an item on one day. Something that began on an
 * earlier day shows when it ends, not a start time that isn't on this day.
 */
export function timeOnDay(item: Pick<TimelineItem, 'start' | 'end' | 'allDay'>, day: Date): { time: string; detail: string | null } {
  if (item.allDay) return { time: 'All day', detail: null };
  const dayStart = startOfDay(day);
  const dayEnd = addDays(dayStart, 1);
  const weekday = (date: Date) => WEEKDAYS[date.getDay()];
  const { start, end } = item;
  if (end && start < dayStart) {
    const detail = `since ${formatClock(start)} ${weekday(start)}`;
    if (end >= dayEnd) return { time: 'All day', detail };
    return { time: `Until ${formatClock(end)}`, detail };
  }
  const endsLater = !!end && end > dayEnd;
  return { time: formatClock(start), detail: end ? `until ${formatClock(end)}${endsLater ? ` ${weekday(end)}` : ''}` : null };
}

/** An item's whole time on one day: "7:00 am to 11:00 am", "Until 6:00 am, since 10:00 pm Tue" or "Any time". */
export function planTime(item: Pick<TimelineItem, 'kind' | 'start' | 'end' | 'allDay'>, day: Date): string {
  // A task or routine without a time can be done at any point in the day.
  if (item.allDay && (item.kind === 'task' || item.kind === 'routine')) return 'Any time';
  const { time, detail } = timeOnDay(item, day);
  const text = !detail ? time : detail.startsWith('until ') ? `${time} to ${detail.slice(6)}` : `${time}, ${detail}`;
  // Keeps "9:00 am" together when the time takes two lines.
  return text.replace(/ (?=[ap]m\b)/g, '\u00a0');
}

/** The two parts of planTime, for a list with its times down the side: "7:00 am" and "Until 11:00 am". */
export function planTimeParts(item: Pick<TimelineItem, 'kind' | 'start' | 'end' | 'allDay'>, day: Date): { time: string; rest: string | null } {
  if (item.allDay && (item.kind === 'task' || item.kind === 'routine')) return { time: 'Any time', rest: null };
  const { time, detail } = timeOnDay(item, day);
  const whole = (text: string) => text.replace(/ (?=[ap]m\b)/g, '\u00a0');
  return { time: whole(time), rest: detail ? whole(detail[0].toUpperCase() + detail.slice(1)) : null };
}

/**
 * What one person still has on today, for beside the date: timed plans in
 * order, then the ones for any time. Routines are left out, because they run
 * most days and would hide the rest.
 */
export function stillToCome(items: TimelineItem[], meId: string, now: Date): TimelineItem[] {
  return items
    .filter((i) => isMine(i, meId) && i.kind !== 'routine' && i.kind !== 'birthday' && !i.done && !isOver(i, now))
    .sort((a, b) => Number(a.allDay) - Number(b.allDay) || a.start.getTime() - b.start.getTime());
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function formatDayLabel(date: Date, today: Date = new Date()): string {
  const diff = Math.round((startOfDay(date).getTime() - startOfDay(today).getTime()) / DAY_MS);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  return formatDay(date);
}

/** Today, tomorrow and yesterday in small letters, for the middle of a sentence. */
export function formatDayInSentence(date: Date, today: Date = new Date()): string {
  return formatDayLabel(date, today).replace(/^(Today|Tomorrow|Yesterday)$/, (word) => word.toLowerCase());
}

/** Always the date, like "Thu 24 Dec", for the start or end of a week or pay period. */
export function formatDay(date: Date): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]}`;
}

/** The days a week covers, like "21 to 27 Dec" or "28 Dec to 3 Jan". */
export function formatDayRange(from: Date, to: Date): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const start = from.getMonth() === to.getMonth() ? `${from.getDate()}` : `${from.getDate()} ${months[from.getMonth()]}`;
  return `${start} to ${to.getDate()} ${months[to.getMonth()]}`;
}

/** A picked date with its year, like "Thu 24 Dec 2026". */
export function formatLongDate(date: Date): string {
  const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${days[date.getDay()]} ${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}
