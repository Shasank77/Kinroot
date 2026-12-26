import type { SymbolViewProps } from './SymbolView';

/** The icon for each kind of thing. A tile, the section it opens and the plans in the lists all use the same one. */
export const ICONS = {
  activity: { ios: 'figure.run', android: 'directions_run', web: 'directions_run' },
  birthday: { ios: 'birthday.cake', android: 'cake', web: 'cake' },
  calendar: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  challenge: { ios: 'trophy', android: 'trophy', web: 'trophy' },
  dayOff: { ios: 'beach.umbrella', android: 'beach_access', web: 'beach_access' },
  hours: { ios: 'clock', android: 'schedule', web: 'schedule' },
  household: { ios: 'person.3', android: 'groups', web: 'groups' },
  money: { ios: 'dollarsign.circle', android: 'payments', web: 'payments' },
  news: { ios: 'sparkles', android: 'auto_awesome', web: 'auto_awesome' },
  notice: { ios: 'bell', android: 'notifications', web: 'notifications' },
  phone: { ios: 'iphone', android: 'smartphone', web: 'smartphone' },
  repeat: { ios: 'repeat', android: 'repeat', web: 'repeat' },
  routine: { ios: 'checklist', android: 'checklist', web: 'checklist' },
  shopping: { ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' },
  sleep: { ios: 'moon', android: 'bedtime', web: 'bedtime' },
  start: { ios: 'flag', android: 'flag', web: 'flag' },
  steps: { ios: 'figure.walk', android: 'directions_walk', web: 'directions_walk' },
  task: { ios: 'checkmark.circle', android: 'task_alt', web: 'task_alt' },
  work: { ios: 'briefcase', android: 'work', web: 'work' },
  workout: { ios: 'dumbbell', android: 'fitness_center', web: 'fitness_center' },
} as const satisfies Record<string, SymbolViewProps['name']>;

export type IconFor = keyof typeof ICONS;
