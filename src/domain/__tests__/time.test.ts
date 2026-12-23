import { formatTime, parseTime } from '../time';

describe('formatTime', () => {
  it('formats morning, noon, evening and midnight', () => {
    expect(formatTime('06:00')).toBe('6:00 am');
    expect(formatTime('12:05')).toBe('12:05 pm');
    expect(formatTime('18:30:00')).toBe('6:30 pm');
    expect(formatTime('00:15')).toBe('12:15 am');
  });
});

describe('parseTime', () => {
  it.each([
    ['6', '06:00'],
    ['6:30', '06:30'],
    ['6.30 am', '06:30'],
    ['6:30pm', '18:30'],
    ['12 am', '00:00'],
    ['12 pm', '12:00'],
    ['18:05', '18:05'],
    ['0630', '06:30'],
  ])('reads %s', (text, expected) => {
    expect(parseTime(text)).toBe(expected);
  });

  it.each(['', 'soon', '25:00', '6:75', '13 pm', '0 am'])('rejects %s', (text) => {
    expect(parseTime(text)).toBeNull();
  });
});
