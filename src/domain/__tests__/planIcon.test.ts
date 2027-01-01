import { planIcon, planMotion } from '../planIcon';

it.each([
  ['Football training', 'football'],
  ['Birthday dinner', 'birthday'],
  ['Dinner with Nan', 'food'],
  ['DENTIST', 'tooth'],
  ['Coffee with Priya', 'coffee'],
  ['Café catch-up', 'coffee'],
  ['Book the car service', 'car'],
  ['Wrap the presents', 'gift'],
  ['Daycare drop-off', 'school'],
  // Whole words only.
  ['Career day', 'calendar'],
  ['Party of Bill', 'party'],
  ['Startup night', 'calendar'],
  ['Something else', 'calendar'],
])('%s', (title, icon) => {
  expect(planIcon({ kind: 'event', title })).toBe(icon);
});

it('goes by the activity, not the name of the child', () => {
  expect(planIcon({ kind: 'activity', title: 'Art: Swimming lesson' })).toBe('swim');
  expect(planIcon({ kind: 'activity', title: 'Art: Scouts' })).toBe('activity');
});

it('keeps the usual icon for work, days off and plans without a match', () => {
  expect(planIcon({ kind: 'work', title: 'Art at work' })).toBe('work');
  expect(planIcon({ kind: 'off', title: 'Sam on holiday' })).toBe('dayOff');
  expect(planIcon({ kind: 'task', title: 'Sign the form' })).toBe('todo');
});

it('moves the icon in a way that fits it', () => {
  expect(planMotion('car')).toBe('go');
  expect(planMotion('football')).toBe('hop');
  expect(planMotion('work')).toBe('sway');
});
