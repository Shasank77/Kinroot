import {
  autoMinutes,
  challengeToDraft,
  describeChallenge,
  draftToChallenge,
  minutesByMember,
  newChallengeDraft,
  parseMinutes,
  totalMinutes,
  validateChallengeDraft,
  type Challenge,
} from '../challenges';

const row = (memberId: string, onDate: string, minutes: number, source: 'manual' | 'auto' = 'manual') => ({
  id: `${memberId}${onDate}${minutes}`,
  memberId,
  onDate,
  minutes,
  source,
});
const challenge = (patch: Partial<Challenge> = {}): Challenge => ({
  id: 'c',
  title: 'Move',
  goalMinutes: 100,
  startsOn: '2027-04-01',
  endsOn: '2027-04-07',
  minutes: [],
  ...patch,
});

describe('challenge minutes', () => {
  it('adds typed minutes, and counts the larger when the phone added some the same day', () => {
    const c = challenge({
      minutes: [
        row('a', '2027-04-01', 20),
        row('a', '2027-04-01', 15),
        row('a', '2027-04-01', 30, 'auto'),
        row('a', '2027-04-02', 10),
        row('a', '2027-04-02', 25, 'auto'),
        row('b', '2027-04-02', 5),
      ],
    });
    expect([...minutesByMember(c)]).toEqual([['a', 60], ['b', 5]]);
    expect(totalMinutes(c)).toBe(65);
  });

  it('does not count a workout twice when the phone saw it too', () => {
    expect(autoMinutes(40, 30)).toBe(40);
    expect(autoMinutes(null, 30)).toBe(30);
    expect(autoMinutes(null, 0)).toBe(0);
  });

  it('accepts whole minutes only', () => {
    expect([parseMinutes('30'), parseMinutes(''), parseMinutes('0'), parseMinutes('2.5'), parseMinutes('601')]).toEqual([30, null, null, null, null]);
  });
});

describe('describeChallenge', () => {
  // The clocks go back in Sydney on 4 April 2027.
  it.each([
    [new Date(2027, 2, 31, 9), 'Starts Thursday 1 April'],
    [new Date(2027, 3, 3, 9), '4 days left'],
    [new Date(2027, 3, 6, 23), '1 day left'],
    [new Date(2027, 3, 7, 9), 'Last day'],
    [new Date(2027, 3, 8, 9), 'Finished. Every minute counted.'],
  ])('on %s says %s', (now, text) => {
    expect(describeChallenge(challenge(), now).replace(',', '')).toBe(text);
  });

  it('celebrates a reached goal', () => {
    const c = challenge({ minutes: [row('a', '2027-04-01', 100)] });
    expect(describeChallenge(c, new Date(2027, 3, 7))).toBe('Goal reached! Last day');
    expect(describeChallenge(c, new Date(2027, 3, 9))).toContain('You reached the goal together');
  });
});

describe('challenge form', () => {
  it('turns a draft into a challenge and back', () => {
    const draft = newChallengeDraft(new Date(2027, 3, 1), 4);
    expect(validateChallengeDraft(draft)).toEqual({});
    const input = draftToChallenge(draft);
    expect(input).toEqual({ title: 'Move together', goalMinutes: 560, startsOn: '2027-04-01', endsOn: '2027-04-07' });
    expect(challengeToDraft({ ...input, id: 'c', minutes: [] })).toEqual(draft);
  });

  it('explains what is wrong', () => {
    expect(Object.keys(validateChallengeDraft({ title: ' ', goal: '', startsOn: 'soon', days: '7' }))).toEqual(['title', 'goal', 'startsOn']);
  });
});
