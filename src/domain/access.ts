/**
 * What each member with a sign-in can see and do, set by the household's
 * primary account holder. Kinroot doesn't use ages for this.
 */
export type MemberAccess = 'full' | 'family' | 'own';

export const ACCESS_LEVELS: Record<MemberAccess, { label: string; description: string }> = {
  full: {
    label: 'Full',
    description: 'Sees everything shared and manages the household: people, events, routines and invites.',
  },
  family: {
    label: 'Family',
    description: 'Sees everything shared. Adds to shopping, ticks routines and edits their own details and plans.',
  },
  own: {
    label: 'Own items',
    description: 'Sees only their own details, routines and activities, events they’re in, and the shopping list.',
  },
};

export const ACCESS_ORDER: MemberAccess[] = ['full', 'family', 'own'];

/** Full access manages the household (adds people, events and routines). */
export function canManage(member: { access: MemberAccess } | null | undefined): boolean {
  return member?.access === 'full';
}

export function isPrimaryHolder(
  household: { primaryUserId: string | null } | null | undefined,
  member: { userId: string | null } | null | undefined,
): boolean {
  return !!household?.primaryUserId && !!member?.userId && household.primaryUserId === member.userId;
}

/** Access a new invite starts with. Only the primary holder can give full access. */
export function defaultInviteAccess(kind: 'adult' | 'teen', inviterIsPrimary: boolean): MemberAccess {
  return kind === 'adult' && inviterIsPrimary ? 'full' : 'family';
}

/** Lower-cases and trims an email address, or returns null when it doesn't look like one. */
export function normaliseEmail(value: string): string | null {
  const email = value.trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? email : null;
}
