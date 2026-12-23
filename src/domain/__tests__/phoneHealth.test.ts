import { parsePhoneHealthChoices, sleepMinutesFor } from '../phoneHealth';

const day = new Date(2027, 1, 10);
const span = (d: number, h: number, m: number, minutes: number) => {
  const start = new Date(2027, 1, d, h, m);
  return { start, end: new Date(start.getTime() + minutes * 60_000) };
};

describe('sleepMinutesFor', () => {
  it('counts last night, not tonight or the night before', () => {
    expect(sleepMinutesFor(day, [span(8, 22, 0, 480), span(9, 22, 30, 450), span(10, 22, 0, 480)])).toBe(450);
  });

  it('counts time a phone and a watch both recorded once, in any order', () => {
    expect(sleepMinutesFor(day, [span(10, 2, 0, 60), span(9, 23, 0, 420), span(9, 23, 30, 420)])).toBe(450);
  });

  it('keeps a sleep with short wakings together, across midnight', () => {
    expect(sleepMinutesFor(day, [span(9, 22, 0, 90), span(10, 0, 0, 300)])).toBe(390);
  });

  it('counts sleep after a night shift and a later nap', () => {
    expect(sleepMinutesFor(day, [span(10, 8, 0, 360), span(10, 18, 0, 30)])).toBe(390);
  });

  it('is null when nothing was recorded', () => {
    expect(sleepMinutesFor(day, [])).toBeNull();
  });
});

describe('parsePhoneHealthChoices', () => {
  it('is off unless both were saved on', () => {
    expect(parsePhoneHealthChoices(null)).toEqual({ enabled: false, shareMinutes: false });
    expect(parsePhoneHealthChoices('oops')).toEqual({ enabled: false, shareMinutes: false });
    expect(parsePhoneHealthChoices('{"enabled":true,"shareMinutes":"yes"}')).toEqual({ enabled: true, shareMinutes: false });
  });
});
