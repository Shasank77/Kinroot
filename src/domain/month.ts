/** The month view: whole weeks from Monday, and what is on each day. */
import { addDays, startOfDay } from './recurrence';

export function monthStart(day: Date): Date {
  return new Date(day.getFullYear(), day.getMonth(), 1);
}

/** The same place in another month, by its first day. */
export function addMonths(day: Date, months: number): Date {
  return new Date(day.getFullYear(), day.getMonth() + months, 1);
}

/** The first Monday shown, and how many days, always in whole weeks. */
export function monthGrid(day: Date): { from: Date; days: number } {
  const first = monthStart(day);
  const from = addDays(first, -((first.getDay() + 6) % 7));
  const last = addDays(addMonths(day, 1), -1);
  // Rounded, because a day is an hour longer or shorter when daylight saving changes.
  const covered = Math.round((startOfDay(last).getTime() - from.getTime()) / 86_400_000) + 1;
  return { from, days: Math.ceil(covered / 7) * 7 };
}

export function formatMonth(day: Date): string {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${months[day.getMonth()]} ${day.getFullYear()}`;
}
