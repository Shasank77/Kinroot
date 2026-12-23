/**
 * Family challenges: everyone's active minutes add up to one shared goal.
 * There is no ranking, and nothing about weight or calories.
 */
import { parseDate, toDateText } from './eventInput';
import type { MemberKind } from './members';
import { addDays } from './recurrence';

export interface ChallengeMinutes {
  id: string;
  memberId: string;
  onDate: string; // YYYY-MM-DD
  minutes: number;
  /** auto: from the person's own phone, one per day. */
  source: 'manual' | 'auto';
}

export interface Challenge {
  id: string;
  title: string;
  goalMinutes: number;
  startsOn: string;
  endsOn: string;
  minutes: ChallengeMinutes[];
}

export type ChallengeInput = Pick<Challenge, 'title' | 'goalMinutes' | 'startsOn' | 'endsOn'>;

/** A finished challenge stays on the Health tab this many days. */
export const FINISHED_DAYS = 7;

/** Pets don't take part. */
export function challengers<T extends { kind: MemberKind }>(members: T[]): T[] {
  return members.filter((m) => m.kind !== 'pet');
}

/**
 * Minutes for each person. On a day with both typed minutes and minutes from
 * the phone, the larger counts, because they are often the same activity.
 */
export function minutesByMember(challenge: Challenge): Map<string, number> {
  const days = new Map<string, { memberId: string; manual: number; auto: number }>();
  for (const row of challenge.minutes) {
    const key = `${row.memberId}|${row.onDate}`;
    const day = days.get(key) ?? { memberId: row.memberId, manual: 0, auto: 0 };
    day[row.source] += row.minutes;
    days.set(key, day);
  }
  const totals = new Map<string, number>();
  for (const { memberId, manual, auto } of days.values()) {
    totals.set(memberId, (totals.get(memberId) ?? 0) + Math.max(manual, auto));
  }
  return totals;
}

export function totalMinutes(challenge: Challenge): number {
  return [...minutesByMember(challenge).values()].reduce((sum, m) => sum + m, 0);
}

export function isRunning(challenge: Pick<Challenge, 'startsOn' | 'endsOn'>, today: string): boolean {
  return challenge.startsOn <= today && today <= challenge.endsOn;
}

/** "3 days left", "Last day", "Starts Monday" or how it ended. */
export function describeChallenge(challenge: Challenge, now: Date): string {
  const today = toDateText(now);
  const reached = totalMinutes(challenge) >= challenge.goalMinutes;
  if (challenge.endsOn < today) return reached ? 'Finished. You reached the goal together!' : 'Finished. Every minute counted.';
  if (challenge.startsOn > today) {
    const start = parseDate(challenge.startsOn)!;
    return `Starts ${start.toLocaleDateString('en-AU', { weekday: 'long', day: 'numeric', month: 'long' })}`;
  }
  const left = daysBetween(today, challenge.endsOn);
  const time = left === 0 ? 'Last day' : left === 1 ? '1 day left' : `${left} days left`;
  return reached ? `Goal reached! ${time}` : time;
}

function daysBetween(from: string, to: string): number {
  // Rounded, because a day is 23 or 25 hours when the clocks change.
  return Math.round((parseDate(to)!.getTime() - parseDate(from)!.getTime()) / 86_400_000);
}

/** What the phone adds for one day: finished Kinroot workouts are often in the phone's minutes too, so the larger counts. */
export function autoMinutes(phoneMinutes: number | null, workoutMinutes: number): number {
  return Math.max(phoneMinutes ?? 0, workoutMinutes);
}

export const CHALLENGE_IDEAS = ['Move together', 'Walk after dinner', 'Weekend outside', 'Bike month'];
export const CHALLENGE_LENGTHS = [
  { value: '7', label: '1 week' },
  { value: '14', label: '2 weeks' },
  { value: '28', label: '4 weeks' },
];

export interface ChallengeDraft {
  title: string;
  goal: string;
  startsOn: string;
  days: string;
}

export type ChallengeDraftErrors = Partial<Record<'title' | 'goal' | 'startsOn' | 'days', string>>;

/** Starts with 20 minutes a day for each person, to change as they like. */
export function newChallengeDraft(now: Date, people: number): ChallengeDraft {
  return { title: CHALLENGE_IDEAS[0], goal: String(20 * 7 * Math.max(1, people)), startsOn: toDateText(now), days: '7' };
}

export function challengeToDraft(challenge: Challenge): ChallengeDraft {
  return {
    title: challenge.title,
    goal: String(challenge.goalMinutes),
    startsOn: challenge.startsOn,
    days: String(daysBetween(challenge.startsOn, challenge.endsOn) + 1),
  };
}

export function validateChallengeDraft(draft: ChallengeDraft): ChallengeDraftErrors {
  const errors: ChallengeDraftErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = 'Give it a name.';
  else if (title.length > 60) errors.title = 'Keep it under 60 characters.';
  const goal = Number(draft.goal);
  if (!Number.isInteger(goal) || goal < 10 || goal > 100_000) errors.goal = 'Enter 10 to 100,000 minutes.';
  if (!parseDate(draft.startsOn)) errors.startsOn = 'Use the format YYYY-MM-DD, for example 2026-12-24.';
  return errors;
}

export function draftToChallenge(draft: ChallengeDraft): ChallengeInput {
  const start = parseDate(draft.startsOn)!;
  return {
    title: draft.title.trim(),
    goalMinutes: Number(draft.goal),
    startsOn: toDateText(start),
    endsOn: toDateText(addDays(start, Number(draft.days) - 1)),
  };
}

/** Whole minutes someone can type for one go, or null. */
export function parseMinutes(text: string): number | null {
  const minutes = Number(text);
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= 600 ? minutes : null;
}
