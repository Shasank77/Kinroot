/** The quick tour: one short card for each tab, in the order of the tab bar. */
import { can, visibleTabs, type Permissions, type TabName } from './access';
import type { MemberKind } from './members';

export interface TourStep {
  tab: TabName;
  title: string;
  text: string;
}

type Person = { kind: MemberKind; permissions: Permissions };

/** Only the tabs this person sees, in words that fit what they can do. */
export function tourSteps(me: Person | null | undefined, isPrimary: boolean): TourStep[] {
  const tabs = visibleTabs(me, isPrimary);
  const adult = !me || me.kind === 'adult';
  const manages = !me || isPrimary || can(me, 'people', 'edit');
  const steps: TourStep[] = [
    {
      tab: 'index',
      title: 'Today shows what’s on',
      text: 'Tap a day in the week at the top to see it. Your brief sums up the day, and below it are the plans in time order, with tasks you can tick off. The plus button adds anything new, and the magnifying glass finds a plan.',
    },
    {
      tab: 'work',
      title: 'Work keeps your shifts and hours',
      text: 'Add each job or client once, then add your shifts. Kinroot counts your hours and shows how long until the next one. Your jobs and pay stay private to you.',
    },
    {
      tab: 'family',
      title: 'Family is for everything you share',
      text: 'Find tasks, routines, activities and the shopping list here, and see who is doing what.',
    },
    {
      tab: 'health',
      title: adult ? 'Health fits around your day' : 'Health is for family challenges',
      text: adult
        ? 'Turn on My Health to find time for a workout around your shifts and family plans. Only you can see it.'
        : 'Join a family challenge and add your active minutes to the shared goal.',
    },
    {
      tab: 'me',
      title: 'Me holds your settings',
      text: `Set your brief time and reminders${manages ? ', and invite people from Manage users' : ''}. Open Help here for answers, or to take this tour again.`,
    },
  ];
  return steps.filter((step) => tabs.has(step.tab));
}
