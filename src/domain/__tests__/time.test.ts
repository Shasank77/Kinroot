import { formatTime } from '../time';

describe('formatTime', () => {
  it('formats morning, noon, evening and midnight', () => {
    expect(formatTime('06:00')).toBe('6:00 am');
    expect(formatTime('12:05')).toBe('12:05 pm');
    expect(formatTime('18:30:00')).toBe('6:30 pm');
    expect(formatTime('00:15')).toBe('12:15 am');
  });
});
