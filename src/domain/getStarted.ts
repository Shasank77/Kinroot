/** The "Get started" list on Today for people whose household is still new. */
import { can, visibleTabs, type Permissions } from './access';
import type { MemberKind } from './members';

export type StartStepId = 'family' | 'work' | 'event' | 'brief';

export interface StartStep {
  id: StartStepId;
  title: string;
  text: string;
  done: boolean;
}

export interface StartFacts {
  me: { kind: MemberKind; permissions: Permissions; briefEnabled: boolean };
  isPrimary: boolean;
  /** Everyone in the household, this person included. */
  memberCount: number;
  jobCount: number;
  hasWork: boolean;
  hasEvent: boolean;
  /** Null where there are no notifications, such as the web. */
  notificationsAllowed: boolean | null;
}

/** What someone chose to skip, saved on the device. */
export interface StartChoices {
  hidden: boolean;
  skipped: StartStepId[];
}

export const NO_START_CHOICES: StartChoices = { hidden: false, skipped: [] };

/** Every step this person can do, done or not. */
export function startSteps(facts: StartFacts): StartStep[] {
  const { me, isPrimary, jobCount } = facts;
  const steps: StartStep[] = [];
  if (isPrimary || can(me, 'people', 'edit')) {
    steps.push({
      id: 'family',
      title: 'Add your family',
      text: 'Kids, pets and anyone else in your household.',
      done: facts.memberCount > 1,
    });
  }
  if (me.kind === 'adult' && visibleTabs(me, isPrimary).has('work')) {
    steps.push({
      id: 'work',
      title: jobCount > 0 ? 'Add your next shift' : 'Add your job and next shift',
      text: jobCount > 0 ? 'Your job is in. Now add when you work next.' : 'See your hours and a countdown to work.',
      done: jobCount > 0 && facts.hasWork,
    });
  }
  if (isPrimary || can(me, 'calendar', 'edit')) {
    steps.push({
      id: 'event',
      title: 'Add your first event',
      text: 'An appointment, a birthday or a school day.',
      done: facts.hasEvent,
    });
  }
  if (facts.notificationsAllowed !== null) {
    steps.push({
      id: 'brief',
      title: 'Turn on the morning brief',
      text: 'Pick a time and your phone sends you the day’s plans.',
      // Turning the brief off is a choice too.
      done: facts.notificationsAllowed || !me.briefEnabled,
    });
  }
  return steps;
}

/** The steps to show, or an empty list once there is nothing left to do. */
export function visibleStartSteps(steps: StartStep[], choices: StartChoices): StartStep[] {
  if (choices.hidden) return [];
  const kept = steps.filter((step) => step.done || !choices.skipped.includes(step.id));
  return kept.some((step) => !step.done) ? kept : [];
}

export function parseStartChoices(raw: string | null): StartChoices {
  if (!raw) return NO_START_CHOICES;
  try {
    const value = (JSON.parse(raw) ?? {}) as Partial<StartChoices>;
    return { hidden: value.hidden === true, skipped: Array.isArray(value.skipped) ? value.skipped : [] };
  } catch {
    return NO_START_CHOICES;
  }
}
