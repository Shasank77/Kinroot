import { readTaskText } from '../taskText';

const now = new Date(2026, 11, 23, 13, 0); // a Wednesday

describe('the day and time typed in a task', () => {
  it.each([
    ['Bins out Tuesday 7 pm', 'Bins out', '2026-12-29', '19:00'],
    ['Bins out 7pm Tuesday', 'Bins out', '2026-12-29', '19:00'],
    ['Call mum tomorrow', 'Call mum', '2026-12-24', null],
    ['Pay rent on 1 Jan', 'Pay rent', '2027-01-01', null],
    ['Pay rent by January 1st', 'Pay rent', '2027-01-01', null],
    ['Dinner at 7', 'Dinner', '2026-12-23', '19:00'],
    ['Swim 9:30', 'Swim', '2026-12-24', '09:30'],
    ['Bins this Wednesday', 'Bins', '2026-12-23', null],
    ['Bins Wednesday', 'Bins', '2026-12-30', null],
    ['Lunch tomorrow at noon', 'Lunch', '2026-12-24', '12:00'],
  ])('reads %s', (text, title, date, time) => {
    expect(readTaskText(text, now)).toEqual({ title, date, time });
  });

  it.each(['Buy eggs for 6', 'Tuesday', 'Buy Friday magazine', 'Order 12', 'Clean the sun room', 'Pay rent on 31 Feb', ''])('leaves %s alone', (text) => {
    expect(readTaskText(text, now)).toBeNull();
  });
});
