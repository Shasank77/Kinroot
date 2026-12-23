import {
  draftToReminder,
  formatMinutes,
  MAX_PLANNED_REMINDERS,
  planReminders,
  reminderToDraft,
  startingReminder,
  validateReminderDraft,
  type ActivityReminder,
} from '../reminders';
import type { FamilyTask } from '../tasks';
import { buildTimeline, type CalendarEvent, type TimelineItem } from '../timeline';

const d = (day: number, h = 0, min = 0) => new Date(2026, 11, day, h, min);
const now = d(23, 12);
const preferences = { enabled: true, usualMinutes: 15 };

function event(partial: Partial<CalendarEvent>): CalendarEvent {
  return {
    id: 'dentist',
    householdId: 'h1',
    title: 'Dentist',
    type: 'event',
    startsAt: d(23, 16, 30).toISOString(),
    endsAt: null,
    allDay: false,
    repeatRule: null,
    memberIds: ['sam'],
    remindDaysBefore: 0,
    ...partial,
  };
}

const items = (...events: CalendarEvent[]): TimelineItem[] => buildTimeline(d(23), d(37), { events, busy: [], members: [] });
const plan = (list: TimelineItem[], reminders: ActivityReminder[] = [], prefs = preferences) =>
  planReminders(list, { meId: 'sam', preferences: prefs, reminders }, now);

describe('planReminders', () => {
  it('reminds about a one-off plan at the usual time, and opens it when tapped', () => {
    expect(plan(items(event({})))).toEqual([
      {
        identifier: `kinroot-activity-event:dentist:${d(23, 16, 30).getTime()}`,
        at: d(23, 16, 15),
        title: 'Dentist',
        body: 'Starts in 15 minutes, at 4:30 pm.',
        url: '/event/dentist',
      },
    ]);
  });

  it('starts off for repeating plans and other people’s plans', () => {
    expect(plan(items(event({ repeatRule: 'FREQ=DAILY' }), event({ id: 'e2', memberIds: ['priya'] })))).toEqual([]);
    // Nobody picked means the whole household.
    expect(plan(items(event({ memberIds: [] })))).toHaveLength(1);
  });

  it('follows what the person chose for each plan', () => {
    const daily = event({ id: 'daily', repeatRule: 'FREQ=DAILY' });
    const chosen: ActivityReminder[] = [
      { eventId: 'daily', activityId: null, taskId: null, enabled: true, minutesBefore: 25 },
      { eventId: 'dentist', activityId: null, taskId: null, enabled: false, minutesBefore: null },
    ];
    const planned = plan(items(event({}), daily), chosen);
    expect(planned).toHaveLength(14);
    expect(planned[0].at).toEqual(d(23, 16, 5));
    expect(planned.every((p) => p.url === '/event/daily')).toBe(true);
  });

  it('is silent when all reminders are off, for all-day plans, and for times already gone', () => {
    expect(plan(items(event({})), [], { ...preferences, enabled: false })).toEqual([]);
    expect(plan(items(event({ allDay: true })))).toEqual([]);
    expect(plan(items(event({ startsAt: d(23, 12, 10).toISOString() })))).toEqual([]);
  });

  it('keeps the soonest ones when there are too many for the phone', () => {
    const many = Array.from({ length: 60 }, (_, i) => event({ id: `e${i}`, startsAt: d(24, 0, 60 - i).toISOString() }));
    const planned = plan(items(...many));
    expect(planned).toHaveLength(MAX_PLANNED_REMINDERS);
    expect(planned[0].url).toBe('/event/e59');
  });
});

describe('what the assigner chose', () => {
  const daily = event({ id: 'daily', repeatRule: 'FREQ=DAILY', reminder: { enabled: true, minutesBefore: 30 } });

  it('is where everyone on the plan starts', () => {
    expect(plan(items(daily))[0].at).toEqual(d(23, 16, 0));
    expect(plan(items(event({ reminder: { enabled: false, minutesBefore: null } })))).toEqual([]);
    // Not on the plan, so not reminded.
    expect(plan(items(event({ memberIds: ['priya'], reminder: { enabled: true, minutesBefore: 30 } })))).toEqual([]);
  });

  it('gives way to the person’s own choice', () => {
    expect(plan(items(daily), [{ eventId: 'daily', activityId: null, taskId: null, enabled: false, minutesBefore: null }])).toEqual([]);
  });
});

describe('task reminders', () => {
  const task: FamilyTask = {
    id: 't1', householdId: 'h1', title: 'Pick up the cake', notes: null, dueOn: '2026-12-24', dueTime: '17:00',
    memberIds: ['sam', 'priya'], createdBy: 'priya', doneAt: null, doneBy: null, reminder: { enabled: true, minutesBefore: 60 },
  };
  const planTask = (partial: Partial<FamilyTask>) =>
    planReminders([], { meId: 'sam', preferences, reminders: [] }, now, [{ ...task, ...partial }]);

  it('counts back from the time the task is due', () => {
    expect(planTask({})).toEqual([
      { identifier: 'kinroot-activity-task:t1', at: d(24, 16), title: 'Pick up the cake', body: 'Due in 1 hour, at 5:00 pm.', url: '/task/t1' },
    ]);
  });

  it('needs a time, an open task and the person on it', () => {
    expect(planTask({ dueTime: null })).toEqual([]);
    expect(planTask({ doneAt: now.toISOString() })).toEqual([]);
    expect(planTask({ memberIds: ['priya'] })).toEqual([]);
  });
});

describe('reminder choices', () => {
  it('starts on only for one-off plans the person is part of', () => {
    expect(startingReminder({ repeats: false, mine: true }).enabled).toBe(true);
    expect(startingReminder({ repeats: true, mine: true }).enabled).toBe(false);
    expect(startingReminder({ repeats: false, mine: false }).enabled).toBe(false);
  });

  it.each([null, 5, 60, 0, 25, 1440])('keeps %s minutes through the form', (minutesBefore) => {
    const setting = { enabled: true, minutesBefore };
    expect(draftToReminder(reminderToDraft(setting, 15))).toEqual(setting);
  });

  it('checks a typed number of minutes', () => {
    const typed = (custom: string) => validateReminderDraft({ enabled: true, choice: 'custom', custom });
    expect(typed(' 20 ')).toBeUndefined();
    for (const bad of ['', '-5', '1.5', 'ten', '1441']) expect(typed(bad)).toMatch(/0 to 1440/);
    expect(validateReminderDraft({ enabled: false, choice: 'custom', custom: '' })).toBeUndefined();
  });

  it('says times in words', () => {
    expect([1, 45, 60, 90, 1440].map(formatMinutes)).toEqual(['1 minute', '45 minutes', '1 hour', '1 hour 30 minutes', '1 day']);
  });
});
