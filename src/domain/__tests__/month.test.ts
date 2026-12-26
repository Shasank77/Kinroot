import { addMonths, formatMonth, monthGrid } from '../month';

describe('the month view', () => {
  it('shows whole weeks from Monday', () => {
    expect(monthGrid(new Date(2026, 11, 23))).toEqual({ from: new Date(2026, 10, 30), days: 35 });
    expect(monthGrid(new Date(2027, 1, 10))).toEqual({ from: new Date(2027, 1, 1), days: 28 });
    // Six weeks, and the month daylight saving ends in Australia.
    expect(monthGrid(new Date(2027, 4, 1))).toEqual({ from: new Date(2027, 3, 26), days: 42 });
    expect(monthGrid(new Date(2027, 3, 4)).days % 7).toBe(0);
  });
  it('moves by a month from any day', () => {
    expect(addMonths(new Date(2027, 0, 31), 1)).toEqual(new Date(2027, 1, 1));
    expect(formatMonth(addMonths(new Date(2026, 11, 23), 1))).toBe('January 2027');
  });
});
