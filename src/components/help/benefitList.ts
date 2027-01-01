import type { SymbolViewProps } from '@/components/ui/SymbolView';
import type { ThemeColours } from '@/theme';

/** What Kinroot does for someone, on the welcome page. `screen` is a picture in public/landing. */
export const BENEFITS: { icon: SymbolViewProps['name']; title: string; text: string; screen: string; tile: keyof ThemeColours['tiles'] }[] = [
  {
    icon: { ios: 'sun.max', android: 'wb_sunny', web: 'wb_sunny' },
    title: 'Start the day knowing what’s on',
    text: 'One short brief with your work, tasks and family plans.',
    screen: 'today',
    tile: 'violet',
  },
  {
    icon: { ios: 'person.3', android: 'groups', web: 'groups' },
    title: 'Share the load at home',
    text: 'Routines, activities, tasks and shopping, and who does what.',
    screen: 'family',
    tile: 'blue',
  },
  {
    icon: { ios: 'briefcase', android: 'work', web: 'work' },
    title: 'Keep track of work',
    text: 'Log hours for every job and see what you can expect to earn.',
    screen: 'work',
    tile: 'amber',
  },
];
