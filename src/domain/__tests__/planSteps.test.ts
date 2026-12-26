import { ACCESS_PRESETS } from '../access';
import { cleanSteps, draftToEvent, eventToDraft, newEventDraft } from '../eventInput';
import { canTickPlan, tickedSteps, ticksOf, type PlanCheck } from '../planSteps';
import { buildTimeline, planTimeParts, type CalendarEvent } from '../timeline';

const run: CalendarEvent = {
  id: 'e1',
  householdId: 'h1',
  title: 'School run',
  type: 'school',
  startsAt: new Date(2026, 11, 21, 8).toISOString(),
  endsAt: new Date(2026, 11, 21, 8, 30).toISOString(),
  allDay: false,
  repeatRule: 'FREQ=DAILY',
  memberIds: ['mia'],
  remindDaysBefore: 0,
  steps: ['Bag', 'Lunch'],
};
const [monday, tuesday] = buildTimeline(new Date(2026, 11, 21), new Date(2026, 11, 23), { events: [run], busy: [], members: [] });
const check = (more: Partial<PlanCheck>): PlanCheck => ({ eventId: 'e1', activityId: null, onDate: '2026-12-21', step: 'Bag', doneBy: null, ...more });

it('saves steps without spaces, empty ones or repeats', () => {
  expect(cleanSteps([' Bag ', '', 'Lunch', 'bag', '  '])).toEqual(['Bag', 'Lunch']);
  expect(draftToEvent({ ...newEventDraft(new Date(2026, 11, 21)), title: 'Trip', steps: ['Hat', ' '] }).steps).toEqual(['Hat']);
});

it('keeps steps when a plan is opened and saved, also one from before there were steps', () => {
  expect(draftToEvent(eventToDraft(run)).steps).toEqual(['Bag', 'Lunch']);
  expect(eventToDraft({ ...run, steps: undefined }).steps).toEqual([]);
});

it('ticks one day of a repeating plan, and only steps it still has', () => {
  const checks = [check({}), check({ step: 'Old step' }), check({ eventId: 'e2', step: 'Lunch' })];
  expect([...tickedSteps(monday, checks)]).toEqual(['Bag']);
  expect(tickedSteps(tuesday, checks).size).toBe(0);
});

it('gathers one plan’s ticks from lists that overlap, to bring back with it', () => {
  const lists = [[check({}), check({ eventId: 'e2' })], undefined, [check({}), check({ onDate: '2026-12-22', step: 'Lunch' }), check({ step: 'Old step' })]];
  expect(ticksOf({ eventId: 'e1' }, ['Bag', 'Lunch'], lists)).toEqual([
    { onDate: '2026-12-21', step: 'Bag' },
    { onDate: '2026-12-22', step: 'Lunch' },
  ]);
});

it('lets people on a plan and its editors tick', () => {
  const own = { id: 'mia', permissions: ACCESS_PRESETS.own };
  expect(canTickPlan(own, monday)).toBe(true);
  expect(canTickPlan({ ...own, id: 'leo' }, monday)).toBe(false);
  expect(canTickPlan({ ...own, id: 'leo' }, { kind: 'event', memberIds: [] })).toBe(true);
  expect(canTickPlan({ id: 'sam', permissions: ACCESS_PRESETS.full }, monday)).toBe(true);
  expect(canTickPlan({ ...own, permissions: { ...own.permissions, calendar: 'none' } }, monday)).toBe(false);
});

it('splits a plan’s time for the side of its card', () => {
  expect(planTimeParts(monday, new Date(2026, 11, 21))).toEqual({ time: '8:00\u00a0am', rest: 'Until 8:30\u00a0am' });
  const night = { kind: 'work' as const, start: new Date(2026, 11, 21, 22), end: new Date(2026, 11, 22, 6), allDay: false };
  expect(planTimeParts(night, new Date(2026, 11, 22))).toEqual({ time: 'Until 6:00\u00a0am', rest: 'Since 10:00\u00a0pm Mon' });
  expect(planTimeParts({ ...night, kind: 'task', allDay: true, end: null }, night.start)).toEqual({ time: 'Any time', rest: null });
});
