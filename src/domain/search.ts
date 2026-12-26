/** Finds plans by name, for the search page. */
import type { Activity, Routine } from './family';
import { addDays, occurrences, parseRule, startOfDay } from './recurrence';
import type { ShoppingItem } from './shopping';
import { sortTasks, type FamilyTask } from './tasks';
import { eventStart, type CalendarEvent } from './timeline';

export interface FoundPlan {
  key: string;
  kind: 'event' | 'activity' | 'task' | 'routine' | 'shopping' | 'birthday';
  id: string;
  title: string;
  /** The next time it happens, or the last time when it's over. Null for what has no date. */
  when: Date | null;
  allDay: boolean;
  /** It won't happen again, or is done. */
  over: boolean;
  memberIds: string[];
}

export interface SearchData {
  events: CalendarEvent[];
  activities: Activity[];
  tasks: FamilyTask[];
  routines: Routine[];
  shopping: ShoppingItem[];
  people: { id: string; name: string }[];
  birthdays: { id: string; name: string; birthday: string | null }[];
}

/** How far to look for the next time a repeating plan happens. A yearly one is always within it. */
const AHEAD_DAYS = 370;

/** Lower case without accents, so "cafe" finds "Café". */
function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/**
 * Every plan whose name, notes or people have all the words. What is still to
 * come is first, soonest at the top, then what is over, newest first.
 */
export function searchPlans(query: string, data: SearchData, now: Date): FoundPlan[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const names = new Map(data.people.map((p) => [p.id, p.name]));
  const matches = (memberIds: string[], ...texts: (string | null | undefined)[]) => {
    const all = plain([...texts, ...memberIds.map((id) => names.get(id))].filter(Boolean).join(' '));
    return words.every((word) => all.includes(word));
  };
  const today = startOfDay(now);
  const found: FoundPlan[] = [];

  for (const event of data.events) {
    if (!matches(event.memberIds, event.title, event.place)) continue;
    const start = eventStart(event);
    const { when, over } = nextTime(start, event.endsAt, event.allDay, event.repeatRule, now, today);
    found.push({ key: `event:${event.id}`, kind: 'event', id: event.id, title: event.title, when, allDay: event.allDay, over, memberIds: event.memberIds });
  }
  for (const activity of data.activities) {
    const memberIds = [activity.memberId, ...(activity.helperMemberId ? [activity.helperMemberId] : [])];
    if (!matches(memberIds, activity.title, activity.place, activity.notes)) continue;
    const { when, over } = nextTime(new Date(activity.startsAt), activity.endsAt, false, activity.repeatRule, now, today);
    found.push({ key: `activity:${activity.id}`, kind: 'activity', id: activity.id, title: activity.title, when, allDay: false, over, memberIds });
  }
  for (const task of sortTasks(data.tasks)) {
    if (!matches(task.memberIds, task.title, task.notes)) continue;
    const when = task.dueOn ? new Date(`${task.dueOn}T${task.dueTime ?? '00:00'}`) : null;
    found.push({ key: `task:${task.id}`, kind: 'task', id: task.id, title: task.title, when, allDay: !task.dueTime, over: !!task.doneAt, memberIds: task.memberIds });
  }
  for (const routine of data.routines) {
    if (!matches([routine.memberId], routine.name, ...routine.items.map((i) => i.title))) continue;
    found.push({ key: `routine:${routine.id}`, kind: 'routine', id: routine.id, title: routine.name, when: null, allDay: true, over: false, memberIds: [routine.memberId] });
  }
  for (const item of data.shopping) {
    if (!matches([], item.name)) continue;
    found.push({ key: `shopping:${item.id}`, kind: 'shopping', id: item.id, title: item.name, when: null, allDay: true, over: !!item.checkedAt, memberIds: [] });
  }

  for (const { id, name, birthday } of data.birthdays) {
    const title = `${name}’s birthday`;
    if (!birthday || !matches([], title)) continue;
    const [year, month, day] = birthday.split('-').map(Number);
    const { when } = nextTime(new Date(year, month - 1, day), null, true, 'FREQ=YEARLY', now, today);
    found.push({ key: `birthday:${id}`, kind: 'birthday', id, title, when, allDay: true, over: false, memberIds: [] });
  }

  const time = (plan: FoundPlan) => plan.when?.getTime() ?? Infinity;
  return found.sort((a, b) => {
    if (a.over !== b.over) return Number(a.over) - Number(b.over);
    // Two without a date would be Infinity minus Infinity.
    if (time(a) === time(b)) return a.title.localeCompare(b.title);
    if (!a.when || !b.when) return a.when ? -1 : 1;
    return a.over ? time(b) - time(a) : time(a) - time(b);
  });
}

function nextTime(start: Date, endsAt: string | null, allDay: boolean, repeatRule: string | null, now: Date, today: Date): { when: Date; over: boolean } {
  const length = allDay ? 86_400_000 : endsAt ? new Date(endsAt).getTime() - start.getTime() : 0;
  const rule = parseRule(repeatRule);
  if (start > now) return { when: start, over: false };
  const next = occurrences(start, length, rule, allDay ? today : now, addDays(today, AHEAD_DAYS))[0];
  return next ? { when: next, over: false } : { when: start, over: true };
}
