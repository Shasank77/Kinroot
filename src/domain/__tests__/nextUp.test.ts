import { formatTimeLeft, formatWhen, nextUp } from '../nextUp';
import type { TimelineItem } from '../timeline';
import type { WorkEntry } from '../work';

const d = (day: number, h = 0, min = 0, s = 0) => new Date(2026, 11, day, h, min, s);

function entry(id: string, start: Date, end: Date, partial: Partial<WorkEntry> = {}): WorkEntry {
  return {
    id,
    jobId: 'cafe',
    memberId: 'sam',
    kind: 'shift',
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    breakMinutes: 0,
    fixedAmount: null,
    status: 'planned',
    notes: null,
    ...partial,
  };
}

function item(partial: Partial<TimelineItem>): TimelineItem {
  return { key: 'x', kind: 'activity', title: 'Swimming', start: d(23, 20), end: null, allDay: false, memberIds: ['sam'], colour: '#000', ...partial };
}

const jobs = [{ id: 'cafe', name: 'Corner Cafe', colour: '#0F766E' }];
const find = (now: Date, work: WorkEntry[], items: TimelineItem[] = []) => nextUp(now, { meId: 'sam', work, jobs, items });

describe('nextUp', () => {
  const tomorrow = entry('w1', d(24, 7), d(24, 15));

  it('finds the next shift, whatever order entries come in', () => {
    const result = find(d(23, 18), [entry('w2', d(25, 7), d(25, 15)), tomorrow]);
    expect(result.next).toMatchObject({ workId: 'w1', title: 'Corner Cafe', noun: 'shift' });
    expect(result.nextWork).toBeNull();
    expect(result.current).toBeNull();
  });

  it('shows an activity that comes first, and still gives the next shift', () => {
    const result = find(d(23, 18), [tomorrow], [item({})]);
    expect(result.next).toMatchObject({ title: 'Swimming', noun: 'activity' });
    expect(result.nextWork?.workId).toBe('w1');
  });

  it('puts work first when both start together', () => {
    expect(find(d(23, 18), [tomorrow], [item({ start: d(24, 7) })]).next?.kind).toBe('work');
  });

  it('leaves out other people, all-day items, birthdays and the timeline copy of work', () => {
    const others = [
      item({ memberIds: ['priya', 'mia'] }),
      item({ kind: 'event', memberIds: ['priya'] }),
      item({ kind: 'event', allDay: true }),
      item({ kind: 'birthday' }),
      item({ kind: 'work' }),
    ];
    expect(find(d(23, 18), [], others).next).toBeNull();
  });

  it('counts whole-household events and phone calendar events', () => {
    expect(find(d(23, 18), [], [item({ kind: 'event', memberIds: [] })]).next?.title).toBe('Swimming');
    expect(find(d(23, 18), [], [item({ kind: 'phone' })]).next?.title).toBe('Swimming');
  });

  it('knows an overnight shift is under way, and moves on once it ends', () => {
    const night = entry('n', d(23, 22), d(24, 6));
    const later = entry('l', d(24, 22), d(25, 6));
    const during = find(d(24, 1), [night, later]);
    expect(during.current?.workId).toBe('n');
    expect(during.next?.workId).toBe('l');
    expect(find(d(24, 6), [night, later]).current).toBeNull();
    expect(find(d(23, 22), [night]).current?.workId).toBe('n');
  });

  it('leaves out work already marked as worked', () => {
    expect(find(d(23, 18), [{ ...tomorrow, status: 'done' }]).next).toBeNull();
  });
});

describe('countdown words', () => {
  it.each([
    [d(24, 7), '13 hours'],
    [d(23, 19), '1 hour'],
    [d(23, 19, 5), '1 hour 5 min'],
    [d(23, 18, 25), '25 min'],
    [d(23, 18, 0, 20), '1 min'],
    [d(24, 18, 40), '1 day'],
    [d(25, 21), '2 days 3 hours'],
    [d(23, 17), 'now'],
  ])('%s', (until, words) => {
    expect(formatTimeLeft(until, d(23, 18))).toBe(words);
  });

  it('says when it is', () => {
    expect(formatWhen({ start: d(24, 7), end: d(24, 15) }, d(23, 18))).toBe('Tomorrow, 7:00 am to 3:00 pm');
    expect(formatWhen({ start: d(23, 20), end: null }, d(23, 18))).toBe('Today, 8:00 pm');
  });
});
