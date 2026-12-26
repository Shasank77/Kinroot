import { describeRule, formatRule, occurrences, parseRule } from '../recurrence';

const d = (y: number, m: number, day: number, h = 0, min = 0) => new Date(y, m - 1, day, h, min);
const hour = 3_600_000;

describe('repeat rules', () => {
  it('parses and formats the supported subset', () => {
    const rule = parseRule('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;UNTIL=20270630');
    expect(rule).toMatchObject({ freq: 'WEEKLY', interval: 2, byDay: [2, 4] });
    expect(formatRule(rule!)).toBe('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH;UNTIL=20270630');
    expect(parseRule('FREQ=HOURLY')).toBeNull();
    expect(parseRule(null)).toBeNull();
  });

  it('describes rules in plain words', () => {
    expect(describeRule(null)).toBe('Does not repeat');
    expect(describeRule(parseRule('FREQ=YEARLY'))).toBe('Every year');
    expect(describeRule(parseRule('FREQ=WEEKLY;BYDAY=TU,TH'))).toBe('Every week on Tue, Thu');
    expect(describeRule(parseRule('FREQ=DAILY;INTERVAL=3'))).toBe('Every 3 days');
  });
});

describe('occurrences', () => {
  it('comes to an end for rules and dates that make no sense', () => {
    const from = d(2026, 12, 1);
    const to = d(2026, 12, 31);
    for (const interval of ['999999999999', '1e999', '0.5', '-3', 'x']) {
      expect(occurrences(d(2026, 11, 5), hour, parseRule(`FREQ=MONTHLY;INTERVAL=${interval}`), from, to)).toEqual([d(2026, 12, 5)]);
    }
    expect(occurrences(new Date(NaN), hour, parseRule('FREQ=MONTHLY'), from, to)).toEqual([]);
    expect(occurrences(d(2026, 12, 5), NaN, parseRule('FREQ=DAILY'), from, to)).toEqual([]);
  });

  it('returns a one-off event only when it overlaps the window', () => {
    const start = d(2026, 12, 24, 9);
    expect(occurrences(start, hour, null, d(2026, 12, 24), d(2026, 12, 25))).toEqual([start]);
    expect(occurrences(start, hour, null, d(2026, 12, 25), d(2026, 12, 26))).toEqual([]);
  });

  it('includes an event that started before the window but runs into it', () => {
    const start = d(2026, 12, 23, 23);
    expect(occurrences(start, 2 * hour, null, d(2026, 12, 24), d(2026, 12, 25))).toEqual([start]);
  });

  it('repeats weekly on chosen days, every other week', () => {
    const start = d(2026, 12, 1, 16, 30); // Tuesday
    const rule = parseRule('FREQ=WEEKLY;INTERVAL=2;BYDAY=TU,TH');
    const got = occurrences(start, hour, rule, d(2026, 12, 1), d(2026, 12, 31));
    expect(got.map((x) => x.getDate())).toEqual([1, 3, 15, 17, 29]);
    expect(got.every((x) => x.getHours() === 16 && x.getMinutes() === 30)).toBe(true);
  });

  it('repeats daily with an end date and a count', () => {
    const start = d(2026, 12, 20, 7);
    expect(occurrences(start, hour, parseRule('FREQ=DAILY;UNTIL=20261222'), d(2026, 12, 1), d(2027, 1, 1))).toHaveLength(3);
    expect(occurrences(start, hour, parseRule('FREQ=DAILY;COUNT=2'), d(2026, 12, 1), d(2027, 1, 1))).toHaveLength(2);
  });

  it('skips months without that date and puts 29 Feb birthdays on the 28th in other years', () => {
    const monthly = occurrences(d(2027, 1, 31, 9), hour, parseRule('FREQ=MONTHLY'), d(2027, 1, 1), d(2027, 6, 1));
    expect(monthly.map((x) => x.getMonth() + 1)).toEqual([1, 3, 5]);
    const leap = occurrences(d(2024, 2, 29), 24 * hour, parseRule('FREQ=YEARLY'), d(2025, 1, 1), d(2029, 1, 1));
    expect(leap).toEqual([d(2025, 2, 28), d(2026, 2, 28), d(2027, 2, 28), d(2028, 2, 29)]);
  });

  it('finds a yearly birthday many years later', () => {
    const got = occurrences(d(2023, 4, 9), 24 * hour, parseRule('FREQ=YEARLY'), d(2027, 4, 1), d(2027, 5, 1));
    expect(got).toEqual([d(2027, 4, 9)]);
  });
});
