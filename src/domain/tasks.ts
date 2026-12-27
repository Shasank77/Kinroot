/** Family tasks: one-off jobs assigned to one or more people, finished with one tick. */
import { can, type Permissions } from './access';
import { parseDate, toDateText } from './eventInput';
import type { MemberKind } from './members';
import type { ReminderSetting } from './reminders';
import type { TaskText } from './taskText';
import { formatTime, parseTime } from './time';
import { formatDayInSentence } from './timeline';

export interface FamilyTask {
  id: string;
  householdId: string;
  title: string;
  notes: string | null;
  dueOn: string | null; // YYYY-MM-DD
  dueTime: string | null; // HH:MM, only with a date
  memberIds: string[];
  createdBy: string | null;
  doneAt: string | null;
  doneBy: string | null;
  /** Only the person it's for sees it, whatever others may see. */
  isPrivate?: boolean;
  /** Where everyone on it starts with reminders. Empty follows the usual rule (sharedReminder). */
  reminder?: ReminderSetting | null;
  /** When it was last changed, as the server wrote it. */
  updatedAt?: string;
}

export type TaskInput = Pick<FamilyTask, 'title' | 'notes' | 'dueOn' | 'dueTime' | 'memberIds' | 'isPrivate' | 'reminder'>;

/** An unread notification, such as being given a task. */
export interface Notice {
  id: string;
  title: string;
  body: string | null;
  /** The task it's about. */
  taskId?: string | null;
}

/** How long finished tasks stay on the Family tab. */
export const DONE_TASK_DAYS = 7;

/** Can assign tasks to anyone, and change or delete any task. */
export function canEditTasks(me: { permissions: Permissions } | null | undefined): boolean {
  return can(me, 'tasks', 'edit');
}

/** People who can't edit tasks still manage ones that are only for themselves. */
export function canEditTask(task: FamilyTask, me: { id: string; permissions: Permissions } | null | undefined): boolean {
  if (!me) return false;
  return canEditTasks(me) || (task.createdBy === me.id && task.memberIds.length === 1 && task.memberIds[0] === me.id);
}

export function canTickTask(task: FamilyTask, me: { id: string; permissions: Permissions } | null | undefined): boolean {
  return !!me && (canEditTasks(me) || task.memberIds.includes(me.id));
}

/** A task can be private to the person who made it, never hidden in someone else's list. */
export function canMakePrivate(task: Pick<FamilyTask, 'createdBy'> | null, me: { id: string }): boolean {
  return !task || task.createdBy === me.id;
}

/** Turns "Only me" on, which leaves just that person on the task, or off. */
export function withPrivate(draft: TaskDraft, isPrivate: boolean, meId: string): TaskDraft {
  return isPrivate ? { ...draft, isPrivate, memberIds: [meId] } : { ...draft, isPrivate };
}

/** A task on one day's brief; late when it was due on an earlier day. */
export type BriefTask = FamilyTask & { late: boolean };

/** Everyone but pets can be given a task. */
export function assignableMembers<T extends { kind: MemberKind }>(members: T[]): T[] {
  return members.filter((m) => m.kind !== 'pet');
}

/** Says who won't be notified because they don't sign in, or null. */
export function noSignInNote(members: { id: string; name: string; userId: string | null }[], selected: string[]): string | null {
  const names = members.filter((m) => selected.includes(m.id) && !m.userId).map((m) => m.name);
  if (names.length === 0) return null;
  return names.length === 1
    ? `${names[0]} has no sign-in, so they won’t get a notification or a brief.`
    : `${joinNames(names)} have no sign-in, so they won’t get a notification or a brief.`;
}

/** What to say once a new task is saved. */
export function taskNotice(draft: Pick<TaskDraft, 'title' | 'memberIds'>, members: { id: string; name: string }[], meId: string): string {
  const others = draft.memberIds.filter((id) => id !== meId);
  if (!others.length) return `${draft.title.trim()} added`;
  const names = others.map((id) => members.find((m) => m.id === id)?.name).filter((name): name is string => !!name);
  return `Task given to ${joinNames(draft.memberIds.includes(meId) ? ['you', ...names] : names)}`;
}

export function joinNames(names: string[]): string {
  if (names.length < 2) return names[0] ?? '';
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}

function byDue(a: FamilyTask, b: FamilyTask): number {
  // Dated tasks first, then by time, with untimed ones after timed ones that day.
  const key = (t: FamilyTask) => `${t.dueOn ?? '9999-99-99'} ${t.dueTime ?? '99:99'}`;
  return key(a).localeCompare(key(b)) || a.title.localeCompare(b.title);
}

/** Open tasks by when they're due, then finished ones, newest first. */
export function sortTasks(tasks: FamilyTask[]): FamilyTask[] {
  const done = tasks.filter((t) => t.doneAt).sort((a, b) => b.doneAt!.localeCompare(a.doneAt!));
  return [...tasks.filter((t) => !t.doneAt).sort(byDue), ...done];
}

export function isOverdue(task: FamilyTask, now: Date): boolean {
  if (task.doneAt || !task.dueOn) return false;
  const today = toDateText(now);
  if (task.dueOn !== today) return task.dueOn < today;
  return !!task.dueTime && task.dueTime < `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/** "Due Fri 25 Dec at 5:00 pm", "Was due …" or "Any time". */
export function describeDue(task: FamilyTask, now: Date): string {
  const day = task.dueOn ? parseDate(task.dueOn) : null;
  if (!day) return 'Any time';
  const label = formatDayInSentence(day, now);
  return `${isOverdue(task, now) ? 'Was due' : 'Due'} ${label}${task.dueTime ? ` at ${formatTime(task.dueTime)}` : ''}`;
}

/**
 * One person's open tasks for a day's brief. Read on the day itself, it
 * also has tasks that are late and ones with no date, so they aren't lost.
 */
export function tasksForBrief(tasks: FamilyTask[], meId: string, day: Date, readOnTheDay: boolean): BriefTask[] {
  const date = toDateText(day);
  return tasks
    .filter((t) => !t.doneAt && t.memberIds.includes(meId))
    .filter((t) => t.dueOn === date || (readOnTheDay && (!t.dueOn || t.dueOn < date)))
    .sort(byDue)
    .map((t) => ({ ...t, late: !!t.dueOn && t.dueOn < date }));
}

/** How many open tasks are past their day or time. */
export function countOverdue(tasks: FamilyTask[], now: Date): number {
  return tasks.filter((t) => isOverdue(t, now)).length;
}

/**
 * Today's tasks: open ones that are due by today or have no date, and the ones
 * ticked today. For one person, or everyone the reader may see.
 */
export function tasksToday(tasks: FamilyTask[], now: Date, meId?: string): { done: number; total: number } {
  const today = toDateText(now);
  const mine = tasks.filter((t) => !meId || t.memberIds.includes(meId));
  const done = mine.filter((t) => t.doneAt && toDateText(new Date(t.doneAt)) === today).length;
  const open = mine.filter((t) => !t.doneAt && (!t.dueOn || t.dueOn <= today)).length;
  return { done, total: done + open };
}

export type DueChoice = 'any' | 'today' | 'tomorrow' | 'date';

export interface TaskDraft {
  title: string;
  notes: string;
  due: DueChoice;
  date: string; // used when due is 'date'
  time: string; // as typed, or empty
  memberIds: string[];
  isPrivate: boolean;
}

/** What each part of the form is called when someone else changed it. */
export const TASK_PARTS: Record<keyof TaskDraft, string> = {
  title: 'task',
  notes: 'notes',
  due: 'date',
  date: 'date',
  time: 'time',
  memberIds: 'people',
  isPrivate: 'who can see it',
};

export type TaskDraftErrors = Partial<Record<'title' | 'date' | 'time' | 'memberIds', string>>;

export function newTaskDraft(memberIds: string[] = []): TaskDraft {
  return { title: '', notes: '', due: 'today', date: '', time: '', memberIds, isPrivate: false };
}

export function taskToDraft(task: FamilyTask, now: Date): TaskDraft {
  const { today, tomorrow } = nearDates(now);
  const due: DueChoice = !task.dueOn ? 'any' : task.dueOn === today ? 'today' : task.dueOn === tomorrow ? 'tomorrow' : 'date';
  return {
    title: task.title,
    notes: task.notes ?? '',
    due,
    date: task.dueOn ?? '',
    time: task.dueTime ? formatTime(task.dueTime) : '',
    memberIds: task.memberIds,
    isPrivate: !!task.isPrivate,
  };
}

/** Moves a day and time typed in the title to where they belong. */
export function withTaskText(draft: TaskDraft, text: TaskText, now: Date): TaskDraft {
  const { today, tomorrow } = nearDates(now);
  const due: DueChoice = text.date === today ? 'today' : text.date === tomorrow ? 'tomorrow' : 'date';
  return { ...draft, title: text.title, due, date: due === 'date' ? text.date : draft.date, time: text.time ? formatTime(text.time) : draft.time };
}

export function validateTaskDraft(draft: TaskDraft): TaskDraftErrors {
  const errors: TaskDraftErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = 'Say what needs doing.';
  else if (title.length > 120) errors.title = 'Keep it under 120 characters.';
  if (draft.memberIds.length === 0) errors.memberIds = 'Pick at least one person.';
  if (draft.due === 'date' && !parseDate(draft.date)) errors.date = 'Pick a date.';
  if (draft.due !== 'any' && draft.time.trim() && !parseTime(draft.time)) errors.time = 'Pick a time.';
  return errors;
}

export function draftToTask(draft: TaskDraft, now: Date): TaskInput {
  const { today, tomorrow } = nearDates(now);
  const picked = parseDate(draft.date);
  const dueOn = { any: null, today, tomorrow, date: picked ? toDateText(picked) : null }[draft.due];
  return {
    title: draft.title.trim(),
    notes: draft.notes.trim() || null,
    dueOn,
    dueTime: dueOn && draft.time.trim() ? parseTime(draft.time) : null,
    memberIds: draft.memberIds,
    isPrivate: draft.isPrivate,
  };
}

function nearDates(now: Date) {
  return {
    today: toDateText(now),
    tomorrow: toDateText(new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)),
  };
}
