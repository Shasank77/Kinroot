/** Checks for what people type when they add or edit a member. */
import { memberColours } from '@/theme/tokens';

import type { MemberKind } from './members';

export const AU_STATES = ['ACT', 'NSW', 'NT', 'QLD', 'SA', 'TAS', 'VIC', 'WA'] as const;

export interface MemberDraft {
  name: string;
  kind: MemberKind;
  colour: string;
  /** Shown in their circle in place of the initial. */
  emoji?: string | null;
  birthday: string; // YYYY-MM-DD or empty
}

export type DraftErrors = Partial<Record<keyof MemberDraft, string>>;

export function validateName(name: string): string | undefined {
  const trimmed = name.trim();
  if (!trimmed) return 'Add a name.';
  if (trimmed.length > 60) return 'Keep the name under 60 characters.';
  return undefined;
}

export function validateBirthday(value: string, today: Date = new Date()): string | undefined {
  if (!value.trim()) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return 'Pick a date.';
  const [, y, m, d] = match.map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) {
    return 'That date does not exist.';
  }
  const todayUtc = Date.UTC(today.getFullYear(), today.getMonth(), today.getDate());
  if (date.getTime() > todayUtc) return 'A birthday cannot be in the future.';
  if (y < 1900) return 'Check the year.';
  return undefined;
}

export function validateColour(colour: string): string | undefined {
  return /^#[0-9A-Fa-f]{6}$/.test(colour) ? undefined : 'Pick a colour.';
}

export function validateDraft(draft: MemberDraft, today?: Date): DraftErrors {
  const errors: DraftErrors = {};
  const name = validateName(draft.name);
  if (name) errors.name = name;
  const birthday = validateBirthday(draft.birthday, today);
  if (birthday) errors.birthday = birthday;
  const colour = validateColour(draft.colour);
  if (colour) errors.colour = colour;
  return errors;
}

/** Invite codes are 8 letters or digits; people may type spaces or lower case. */
export function normaliseInviteCode(input: string): string {
  return input.replace(/[^0-9a-z]/gi, '').toUpperCase();
}

export function isValidInviteCode(input: string): boolean {
  return /^[0-9A-Z]{8}$/.test(normaliseInviteCode(input));
}

/** The next colour no one in the household uses yet, or the first one. */
export function nextFreeColour(used: string[]): string {
  const taken = new Set(used.map((c) => c.toUpperCase()));
  return memberColours.find((c) => !taken.has(c.toUpperCase())) ?? memberColours[0];
}
