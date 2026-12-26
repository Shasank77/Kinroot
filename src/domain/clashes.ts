/** Plans that are on at the same time as one being added or changed. */
import { formatClock, isMine, type TimelineItem } from './timeline';

const MINUTE = 60_000;

/** The kinds that take up someone's time. Tasks and routines can be fitted around other things. */
const KINDS: TimelineItem['kind'][] = ['event', 'activity', 'work', 'phone', 'workout'];

/** A plan without an end time takes up only the moment it starts. */
function endOf(plan: { start: Date; end: Date | null }): number {
  return Math.max(plan.end?.getTime() ?? 0, plan.start.getTime() + MINUTE);
}

/** Timed plans for any of these people that overlap this one. `isOwn` picks out the plan being changed. */
export function findClashes(
  plan: { start: Date; end: Date | null },
  memberIds: string[],
  items: TimelineItem[],
  isOwn: (item: TimelineItem) => boolean = () => false,
): TimelineItem[] {
  return items.filter(
    (item) =>
      KINDS.includes(item.kind) &&
      !item.allDay &&
      !isOwn(item) &&
      memberIds.some((id) => isMine(item, id)) &&
      item.start.getTime() < endOf(plan) &&
      endOf(item) > plan.start.getTime(),
  );
}

const SHOWN = 3;

/** "Sam at work, 12:00 pm to 4:00 pm", one line each, and how many more. */
export function clashLines(clashes: TimelineItem[]): string[] {
  const lines = clashes
    .slice(0, SHOWN)
    .map((c) => `${c.title}, ${formatClock(c.start)}${c.end ? ` to ${formatClock(c.end)}` : ''}`);
  return clashes.length > SHOWN ? [...lines, `And ${clashes.length - SHOWN} more`] : lines;
}
