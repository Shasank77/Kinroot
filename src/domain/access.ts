/**
 * What each member with a sign-in can see and do, set by the household's
 * primary account holder, area by area. Kinroot doesn't use ages for this.
 * The database holds the same rules (20261223110000_member_permissions.sql).
 */

import type { MemberKind } from './members';

/** Each level includes the ones before it. */
export type PermissionLevel = 'none' | 'own' | 'view' | 'edit';

export type PermissionArea = 'people' | 'calendar' | 'schedules' | 'routines' | 'tasks' | 'shopping' | 'workTimes';

export type Permissions = Record<PermissionArea, PermissionLevel>;

const LEVEL_ORDER: PermissionLevel[] = ['none', 'own', 'view', 'edit'];

export const LEVEL_LABELS: Record<PermissionLevel, string> = {
  none: 'No access',
  own: 'Own only',
  view: 'View',
  edit: 'Edit',
};

export interface AreaInfo {
  area: PermissionArea;
  label: string;
  /** What each level means here. Levels left out don't apply to the area. */
  levels: Partial<Record<PermissionLevel, string>>;
}

export const PERMISSION_AREAS: AreaInfo[] = [
  {
    area: 'calendar',
    label: 'Calendar',
    levels: {
      none: 'Can’t see calendar events.',
      own: 'Sees events they’re in, and ones for the whole household.',
      view: 'Sees every event.',
      edit: 'Sees, adds, changes and deletes events.',
    },
  },
  {
    area: 'schedules',
    label: 'Activities',
    levels: {
      none: 'Can’t see activities.',
      own: 'Sees only their own activities and ones they help with.',
      view: 'Sees everyone’s activities.',
      edit: 'Sees, adds, changes and deletes anyone’s activities.',
    },
  },
  {
    area: 'routines',
    label: 'Routines',
    levels: {
      none: 'Can’t see routines.',
      own: 'Sees and ticks only their own routines and steps they help with.',
      view: 'Sees every routine. Ticks only their own and steps they help with.',
      edit: 'Ticks, adds, changes and deletes any routine.',
    },
  },
  {
    area: 'tasks',
    label: 'Tasks',
    levels: {
      own: 'Sees and ticks tasks given to them, and keeps their own.',
      view: 'Sees everyone’s tasks, except private ones. Ticks only ones given to them, and keeps their own.',
      edit: 'Assigns, changes, ticks and deletes any task, except private ones.',
    },
  },
  {
    area: 'shopping',
    label: 'Shopping list',
    levels: {
      none: 'Can’t see the shopping list.',
      view: 'Sees the list.',
      edit: 'Adds, ticks and removes items.',
    },
  },
  {
    area: 'workTimes',
    label: 'Work times',
    levels: {
      none: 'No Work tab. Can’t log jobs or hours, or see when others work.',
      own: 'Sees only their own work times.',
      view: 'Sees when others are working. Jobs and pay always stay private.',
    },
  },
  {
    area: 'people',
    label: 'People',
    levels: {
      own: 'Sees only their own details.',
      view: 'Sees everyone’s details.',
      edit: 'Adds, changes, invites and removes people, and changes household details.',
    },
  },
];

/** The levels to offer for an area, lowest first. */
export function levelsFor(info: AreaInfo): PermissionLevel[] {
  return LEVEL_ORDER.filter((level) => info.levels[level] !== undefined);
}

/** True when the member has at least this level in the area. */
export function can(
  member: { permissions: Permissions } | null | undefined,
  area: PermissionArea,
  needed: PermissionLevel,
): boolean {
  return !!member && LEVEL_ORDER.indexOf(member.permissions[area]) >= LEVEL_ORDER.indexOf(needed);
}

/** Routine steps: editors tick any; others tick their own routines and steps they help with. */
export function canTickStep(
  member: { id: string; permissions: Permissions } | null | undefined,
  routine: { memberId: string },
  step: { helperMemberId: string | null },
): boolean {
  if (!member) return false;
  if (can(member, 'routines', 'edit')) return true;
  return can(member, 'routines', 'own') && (routine.memberId === member.id || step.helperMemberId === member.id);
}

/** A starting point that fills in every area; an invite carries one. */
export type MemberAccess = 'full' | 'family' | 'own';

export const ACCESS_LEVELS: Record<MemberAccess, { label: string; description: string }> = {
  full: {
    label: 'Full',
    description: 'Sees and changes everything shared: people, calendar, activities, routines, tasks and shopping.',
  },
  family: {
    label: 'Family',
    description: 'Sees everything shared, edits the shopping list and ticks routine steps they help with.',
  },
  own: {
    label: 'Own items',
    description: 'Sees only their own details, routines, activities, tasks and events, and events for the whole household. Edits the shopping list.',
  },
};

export const ACCESS_ORDER: MemberAccess[] = ['full', 'family', 'own'];

export const ACCESS_PRESETS: Record<MemberAccess, Permissions> = {
  full: { people: 'edit', calendar: 'edit', schedules: 'edit', routines: 'edit', tasks: 'edit', shopping: 'edit', workTimes: 'view' },
  family: { people: 'view', calendar: 'view', schedules: 'view', routines: 'view', tasks: 'view', shopping: 'edit', workTimes: 'view' },
  own: { people: 'own', calendar: 'own', schedules: 'own', routines: 'own', tasks: 'own', shopping: 'edit', workTimes: 'own' },
};

/** The starting point these levels match exactly, or null when they are a mix of their own. */
export function matchingAccess(permissions: Permissions): MemberAccess | null {
  return (
    ACCESS_ORDER.find((access) =>
      PERMISSION_AREAS.every(({ area }) => ACCESS_PRESETS[access][area] === permissions[area]),
    ) ?? null
  );
}

/** One line for the Manage users list: the starting point, or what they can edit and what they can't see. */
export function describePermissions(permissions: Permissions): string {
  const preset = matchingAccess(permissions);
  if (preset) return ACCESS_LEVELS[preset].label;
  const names = (level: PermissionLevel) =>
    PERMISSION_AREAS.filter(({ area }) => permissions[area] === level)
      .map(({ label }) => label.toLowerCase())
      .join(', ');
  const edits = names('edit');
  const hidden = names('none');
  return ['Custom', edits ? `edits ${edits}` : 'view only', hidden ? `no ${hidden}` : ''].filter(Boolean).join(' · ');
}

/** Whether someone may send an invite with this access: never more than they have themselves. */
export function canGiveAccess(
  member: { permissions: Permissions } | null | undefined,
  isPrimary: boolean,
  access: MemberAccess,
): boolean {
  if (isPrimary) return true;
  if (access === 'full' || !can(member, 'people', 'edit')) return false;
  return PERMISSION_AREAS.every(({ area }) => can(member, area, ACCESS_PRESETS[access][area]));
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

export type TabName = 'index' | 'work' | 'family' | 'health' | 'me';

/**
 * Which tabs to show this person. Today and Me always show. Work is for
 * adults, because only they can track work, and it hides when the primary
 * account holder gave them no work times. Family hides when they can see none
 * of the calendar, activities, routines or shopping list (their tasks then
 * show on Today). Health always shows: My Health is for adults and seen only
 * by them, and family challenges are for everyone. Permissions never hide a
 * tab from the primary account holder.
 */
export function visibleTabs(member: { kind: MemberKind; permissions: Permissions } | null | undefined, isPrimary: boolean): Set<TabName> {
  const tabs = new Set<TabName>(['index', 'work', 'family', 'health', 'me']);
  if (!member) return tabs;
  if (member.kind !== 'adult') tabs.delete('work');
  if (isPrimary) return tabs;
  if (!can(member, 'workTimes', 'own')) tabs.delete('work');
  const seesFamily =
    can(member, 'calendar', 'own') || can(member, 'schedules', 'own') || can(member, 'routines', 'own') || can(member, 'shopping', 'view');
  if (!seesFamily) tabs.delete('family');
  return tabs;
}
