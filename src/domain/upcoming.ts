/** Birthdays and yearly events in the coming weeks, with a countdown. */
import { occurrences, parseRule, startOfDay } from './recurrence';
import { eventStart, type CalendarEvent, type TimelineMember } from './timeline';

export interface UpcomingItem {
  key: string;
  title: string;
  date: Date;
  daysAway: number;
  /** True once it is within its reminder window, a week ahead for birthdays. */
  remindNow: boolean;
  memberId?: string;
  eventId?: string;
  age?: number;
}

const DAY = 86_400_000;

export function upcoming(
  members: TimelineMember[],
  events: CalendarEvent[],
  today: Date,
  days = 30,
): UpcomingItem[] {
  const from = startOfDay(today);
  const to = new Date(from.getTime() + (days + 1) * DAY);
  const away = (date: Date) => Math.round((startOfDay(date).getTime() - from.getTime()) / DAY);
  const items: UpcomingItem[] = [];

  for (const member of members) {
    if (!member.birthday) continue;
    const [y, m, d] = member.birthday.split('-').map(Number);
    for (const date of occurrences(new Date(y, m - 1, d), DAY, parseRule('FREQ=YEARLY'), from, to)) {
      const daysAway = away(date);
      const age = date.getFullYear() - y;
      items.push({
        key: `birthday:${member.id}:${date.getFullYear()}`,
        title: `${member.name}'s birthday`,
        date,
        daysAway,
        remindNow: daysAway <= 7,
        memberId: member.id,
        age: age > 0 ? age : undefined,
      });
    }
  }

  for (const event of events) {
    const rule = parseRule(event.repeatRule);
    if (event.type !== 'birthday' && rule?.freq !== 'YEARLY') continue;
    for (const date of occurrences(eventStart(event), DAY, rule, from, to)) {
      const daysAway = away(date);
      items.push({
        key: `event:${event.id}:${date.getFullYear()}`,
        title: event.title,
        date,
        daysAway,
        remindNow: daysAway <= event.remindDaysBefore,
        eventId: event.id,
      });
    }
  }

  return items.sort((a, b) => a.daysAway - b.daysAway || a.title.localeCompare(b.title));
}

export function countdown(daysAway: number): string {
  if (daysAway === 0) return 'Today';
  if (daysAway === 1) return 'Tomorrow';
  if (daysAway < 14) return `In ${daysAway} days`;
  return `In ${Math.round(daysAway / 7)} weeks`;
}
