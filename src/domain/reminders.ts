/**
 * Activity reminders: a phone notification some minutes before a calendar
 * event or activity starts, or a task is due. Whoever makes the plan sets
 * where everyone on it starts, and each person can change their own.
 * Separate from the morning brief, which has its own times.
 */
import type { PlannedNotification } from './brief';
import { parseDate } from './eventInput';
import type { FamilyTask } from './tasks';
import { formatClock, isMine, type TimelineItem } from './timeline';

export type ReminderTarget = { eventId: string } | { activityId: string } | { taskId: string };

export interface ReminderSetting {
  enabled: boolean;
  /** Null means the person's usual time. */
  minutesBefore: number | null;
}

/** What one person chose for one event, activity or task. */
export type ActivityReminder = ReminderSetting & { eventId: string | null; activityId: string | null; taskId: string | null };

/** The person's settings under Me. */
export interface ReminderPreferences {
  /** Off silences every activity reminder. */
  enabled: boolean;
  usualMinutes: number;
}

export const MAX_REMINDER_MINUTES = 1440;
export const REMINDER_CHOICES = [5, 15, 30, 60];

/** How many days ahead reminders are put on the phone. */
export const REMINDER_DAYS = 14;
/** iPhones keep only 64 waiting notifications per app; this leaves room for the brief and others. */
export const MAX_PLANNED_REMINDERS = 40;

export const REMINDER_NOTIFICATION_PREFIX = 'kinroot-activity-';

export function findReminder(reminders: ActivityReminder[], target: ReminderTarget): ActivityReminder | undefined {
  return reminders.find((r) => {
    if ('eventId' in target) return r.eventId === target.eventId;
    if ('activityId' in target) return r.activityId === target.activityId;
    return r.taskId === target.taskId;
  });
}

/**
 * What everyone on a plan starts with: what whoever made it chose, or else
 * on for one-off plans and off for repeating ones, so those never pile up.
 */
export function sharedReminder(plan: { reminder?: ReminderSetting | null; repeats: boolean }): ReminderSetting {
  return plan.reminder ?? { enabled: !plan.repeats, minutesBefore: null };
}

/** One person's reminder before they choose their own. People who aren't on the plan get none. */
export function startingReminder(plan: { reminder?: ReminderSetting | null; repeats: boolean; mine: boolean }): ReminderSetting {
  return plan.mine ? sharedReminder(plan) : { enabled: false, minutesBefore: null };
}

/** The reminders to put on the phone, soonest first. All-day plans have no start time, so they have none. */
export function planReminders(
  items: TimelineItem[],
  data: { meId: string; preferences: ReminderPreferences; reminders: ActivityReminder[] },
  now: Date,
  tasks: FamilyTask[] = [],
): PlannedNotification[] {
  if (!data.preferences.enabled) return [];
  const planned: PlannedNotification[] = [];
  const add = (plan: { target: ReminderTarget; key: string; title: string; when: Date; starting: ReminderSetting; verb: string; url: string }) => {
    const setting = findReminder(data.reminders, plan.target) ?? plan.starting;
    if (!setting.enabled) return;
    const minutes = setting.minutesBefore ?? data.preferences.usualMinutes;
    const at = new Date(plan.when.getTime() - minutes * 60_000);
    if (at <= now) return;
    planned.push({
      identifier: `${REMINDER_NOTIFICATION_PREFIX}${plan.key}`,
      at,
      title: plan.title,
      body: `${plan.verb} ${minutes === 0 ? 'now' : `in ${formatMinutes(minutes)}`}, at ${formatClock(plan.when)}.`,
      url: plan.url,
    });
  };

  for (const item of items) {
    const target = item.eventId ? { eventId: item.eventId } : item.activityId ? { activityId: item.activityId } : null;
    if (!target || item.allDay) continue;
    add({
      target,
      key: item.key,
      title: item.title,
      when: item.start,
      starting: startingReminder({ reminder: item.reminder, repeats: !!item.repeats, mine: isMine(item, data.meId) }),
      verb: 'Starts',
      url: item.eventId ? `/event/${item.eventId}` : `/activity/${item.activityId}`,
    });
  }

  for (const task of tasks) {
    const day = task.dueOn ? parseDate(task.dueOn) : null;
    if (task.doneAt || !day || !task.dueTime) continue;
    const [h, m] = task.dueTime.split(':').map(Number);
    add({
      target: { taskId: task.id },
      key: `task:${task.id}`,
      title: task.title,
      when: new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m),
      starting: startingReminder({ reminder: task.reminder, repeats: false, mine: task.memberIds.includes(data.meId) }),
      verb: 'Due',
      url: `/task/${task.id}`,
    });
  }
  return planned.sort((a, b) => a.at.getTime() - b.at.getTime()).slice(0, MAX_PLANNED_REMINDERS);
}

/** "15 minutes", "1 hour", "1 hour 30 minutes", "1 day". */
export function formatMinutes(minutes: number): string {
  const count = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  if (minutes === MAX_REMINDER_MINUTES) return '1 day';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return count(rest, 'minute');
  return rest ? `${count(hours, 'hour')} ${count(rest, 'minute')}` : count(hours, 'hour');
}

/** What the person picks and types: a number of minutes, their usual time, or their own number. */
export interface ReminderDraft {
  enabled: boolean;
  choice: 'usual' | 'custom' | `${number}`;
  custom: string;
}

export function reminderToDraft(setting: ReminderSetting, usualMinutes: number | null): ReminderDraft {
  const minutes = setting.minutesBefore;
  const base = { enabled: setting.enabled, custom: '' };
  if (minutes === null || minutes === usualMinutes) return { ...base, choice: 'usual' };
  if (REMINDER_CHOICES.includes(minutes)) return { ...base, choice: `${minutes}` };
  return { ...base, choice: 'custom', custom: String(minutes) };
}

export function validateReminderDraft(draft: ReminderDraft): string | undefined {
  if (!draft.enabled || draft.choice !== 'custom') return undefined;
  const text = draft.custom.trim();
  return /^\d{1,4}$/.test(text) && Number(text) <= MAX_REMINDER_MINUTES
    ? undefined
    : `Enter minutes from 0 to ${MAX_REMINDER_MINUTES} (1 day).`;
}

/** The setting for a valid draft. A reminder that is off keeps no time. */
export function draftToReminder(draft: ReminderDraft): ReminderSetting {
  if (!draft.enabled || draft.choice === 'usual') return { enabled: draft.enabled, minutesBefore: null };
  return { enabled: true, minutesBefore: Number(draft.choice === 'custom' ? draft.custom.trim() : draft.choice) };
}
