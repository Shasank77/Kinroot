/** Notices when someone else changed a plan while a form was open. */
import { joinNames } from './tasks';

/** What a form was filled in from. */
export interface FormSource<Draft> {
  values: Draft;
  /** When the server says it was last changed. Missing without a server. */
  version?: string;
}

/**
 * The parts that are different now from what the form was filled in with, in
 * words. Compares what people type, so a change that doesn't show in the form,
 * such as a ticked task, doesn't count.
 */
export function changedParts<Draft extends object>(before: Draft, now: Draft, words: Record<keyof Draft, string>): string[] {
  const keys = Object.keys(words) as (keyof Draft)[];
  const changed = keys.filter((key) => JSON.stringify(before[key]) !== JSON.stringify(now[key])).map((key) => words[key]);
  return [...new Set(changed)];
}

/** Shown when a save waits because someone else changed the same things. */
export function changedMessage(changed: string[]): string {
  return `Someone else changed the ${joinNames(changed)} while you had this open, so yours wasn’t saved.`;
}
