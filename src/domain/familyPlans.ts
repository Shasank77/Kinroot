/** Family tasks and routines as timeline items, so Today shows everything given to people, not only events. */
import { parseDate } from './eventInput';
import { routinesForDay, sortItems, type Routine, type RoutineItem } from './family';
import { addDays, startOfDay } from './recurrence';
import type { FamilyTask } from './tasks';
import { sortTimeline, type TimelineItem } from './timeline';

const NEUTRAL = '#64748B';

interface Range {
  /** Start of the first day. */
  from: Date;
  days: number;
  /** Start of today. */
  today: Date;
}

function atTime(day: Date, time: string | null): Date {
  const [h, m] = (time ?? '00:00').split(':').map(Number);
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
}

/**
 * Each task on the day it's due. An open task with no date, or one that was
 * due before the days shown, is under today, so it isn't lost. It stays there,
 * ticked, for the rest of the day it's done, so a wrong tap can be undone.
 */
export function tasksToItems(tasks: FamilyTask[], people: { id: string; colour: string }[], { from, days, today }: Range): TimelineItem[] {
  const to = addDays(from, days);
  const shows = (day: Date) => day >= from && day < to;
  const colours = new Map(people.map((p) => [p.id, p.colour]));
  return tasks.flatMap((task) => {
    const due = task.dueOn ? parseDate(task.dueOn) : null;
    const done = !!task.doneAt;
    const late = !done && !!due && due < today;
    const onDue = !!due && shows(due);
    const doneToday = done && startOfDay(new Date(task.doneAt!)).getTime() === today.getTime();
    const isPast = !due || due < today;
    if (!onDue && ((done && !doneToday) || !isPast || !shows(today))) return [];
    const time = onDue ? task.dueTime : null;
    return [
      {
        key: `task:${task.id}`,
        kind: 'task' as const,
        title: task.title,
        start: atTime(onDue ? due : today, time),
        end: null,
        allDay: !time,
        memberIds: task.memberIds,
        colour: (task.memberIds.length === 1 && colours.get(task.memberIds[0])) || NEUTRAL,
        taskId: task.id,
        ...(task.isPrivate ? { isPrivate: true } : {}),
        ...(done ? { done } : {}),
        ...(late ? { late } : {}),
      },
    ];
  });
}

/** One item per routine on each day it runs, at the time of its first step. */
export function routinesToItems(routines: Routine[], people: { id: string; name: string; colour: string }[], { from, days }: Omit<Range, 'today'>): TimelineItem[] {
  const byId = new Map(people.map((p) => [p.id, p]));
  const items: TimelineItem[] = [];
  for (let i = 0; i < days; i += 1) {
    const day = addDays(startOfDay(from), i);
    for (const routine of routinesForDay(routines, day)) {
      const who = byId.get(routine.memberId);
      const time = sortItems(routine.items)[0]?.atTime ?? null;
      items.push({
        key: `routine:${routine.id}:${day.getTime()}`,
        kind: 'routine',
        title: who ? `${who.name}: ${routine.name}` : routine.name,
        start: atTime(day, time),
        end: null,
        allDay: !time,
        memberIds: [...new Set([routine.memberId, ...helpers(routine.items)])],
        colour: who?.colour ?? NEUTRAL,
        routineId: routine.id,
        steps: routine.items.length,
      });
    }
  }
  return items;
}

function helpers(items: RoutineItem[]): string[] {
  return items.flatMap((i) => (i.helperMemberId ? [i.helperMemberId] : []));
}

/** The timeline with the family's tasks and routines in their places. */
export function withFamilyPlans(
  items: TimelineItem[],
  data: { tasks: FamilyTask[]; routines: Routine[]; people: { id: string; name: string; colour: string }[] },
  range: Range,
): TimelineItem[] {
  return sortTimeline([...items, ...tasksToItems(data.tasks, data.people, range), ...routinesToItems(data.routines, data.people, range)]);
}
