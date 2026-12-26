/** Steps inside an event or activity, such as the bag, lunch and shoes for a school morning, ticked for each day. */
import { can, type Permissions } from './access';
import { toDateText } from './eventInput';
import { isMine, type TimelineItem } from './timeline';

export type PlanTarget = { eventId: string } | { activityId: string };

export interface PlanCheck {
  eventId: string | null;
  activityId: string | null;
  /** The day the plan starts, YYYY-MM-DD. */
  onDate: string;
  step: string;
  doneBy: string | null;
}

/** The plan a timeline item is, for its ticks. */
export function planTarget(item: Pick<TimelineItem, 'eventId' | 'activityId'>): PlanTarget | null {
  if (item.eventId) return { eventId: item.eventId };
  return item.activityId ? { activityId: item.activityId } : null;
}

export function isCheckFor(check: PlanCheck, target: PlanTarget, onDate: string): boolean {
  if (check.onDate !== onDate) return false;
  return 'eventId' in target ? check.eventId === target.eventId : check.activityId === target.activityId;
}

/** The steps ticked for the day this item starts on. A tick for a step that has since been renamed doesn't count. */
export function tickedSteps(item: Pick<TimelineItem, 'eventId' | 'activityId' | 'start' | 'checklist'>, checks: PlanCheck[]): Set<string> {
  const target = planTarget(item);
  if (!target) return new Set();
  const date = toDateText(item.start);
  const ticked = new Set(checks.filter((c) => isCheckFor(c, target, date)).map((c) => c.step));
  return new Set((item.checklist ?? []).filter((step) => ticked.has(step)));
}

/** Whoever may change the plan ticks its steps, and so do the people on it. The database holds the same rule. */
export function canTickPlan(
  member: { id: string; permissions: Permissions } | null | undefined,
  item: Pick<TimelineItem, 'kind' | 'memberIds'>,
): boolean {
  if (!member) return false;
  const area = item.kind === 'activity' ? 'schedules' : 'calendar';
  return can(member, area, 'edit') || (can(member, area, 'own') && isMine(item, member.id));
}
