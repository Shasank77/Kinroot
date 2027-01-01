import { isAuthSessionMissingError, type PostgrestError, type SupabaseClient } from '@supabase/supabase-js';

import { ACCESS_PRESETS, matchingAccess, type MemberAccess, type PermissionLevel } from '@/domain/access';
import { toDateText, type EventInput } from '@/domain/eventInput';
import type { Activity, ActivityInput, Routine } from '@/domain/family';
import type { Challenge, ChallengeMinutes } from '@/domain/challenges';
import type { EnergyLevel, Habit, Workout } from '@/domain/health';
import { normaliseInviteCode } from '@/domain/memberInput';
import type { MemberKind } from '@/domain/members';
import type { RateRule } from '@/domain/pay';
import type { PlanId } from '@/domain/plans';
import type { ReminderSetting } from '@/domain/reminders';
import type { ShoppingItem } from '@/domain/shopping';
import { DONE_TASK_DAYS, type FamilyTask, type Notice } from '@/domain/tasks';
import type { CalendarEvent, EventType } from '@/domain/timeline';
import type { RegularShift, RegularShiftInput } from '@/domain/regularShifts';
import { shiftsIn, type Roster, type RosterShift } from '@/domain/rosters';
import type { FamilyTimeOff, TimeOff, TimeOffInput } from '@/domain/timeOff';
import type { Job, JobInput, WorkEntry, WorkEntryInput } from '@/domain/work';

import { ChangedError, FriendlyError, type Household, type HouseholdRepo, type Member, type MemberPatch, type PersonName } from './types';

interface MemberRow {
  id: string;
  household_id: string;
  user_id: string | null;
  name: string;
  kind: MemberKind;
  colour: string;
  emoji: string | null;
  birthday: string | null;
  brief_time: string;
  brief_enabled: boolean;
  evening_brief_time: string | null;
  reminders_enabled: boolean;
  reminder_minutes: number;
  access: MemberAccess;
  can_people: PermissionLevel;
  can_calendar: PermissionLevel;
  can_schedules: PermissionLevel;
  can_routines: PermissionLevel;
  can_tasks: PermissionLevel;
  can_shopping: PermissionLevel;
  can_work_times: PermissionLevel;
}

interface EmailInviteRow {
  id: string;
  household_name: string;
  invited_by: string | null;
  kind: 'adult' | 'teen';
  access: MemberAccess;
  expires_at: string;
}

interface DeletionPreviewRow {
  household_id: string;
  household_name: string;
  deletes_household: boolean;
  other_adults: number;
  teens_with_login: number;
  dependents: number;
}

interface HouseholdRow {
  id: string;
  name: string;
  time_zone: string;
  state: string | null;
  country: string;
  primary_user_id: string | null;
}

/** The reminder columns events, activities and tasks share. */
interface RemindColumns {
  remind: boolean | null;
  remind_minutes: number | null;
}

function toReminder(row: RemindColumns): ReminderSetting | null {
  return row.remind === null ? null : { enabled: row.remind, minutesBefore: row.remind_minutes };
}

function remindColumns(reminder: ReminderSetting | null | undefined): RemindColumns {
  return { remind: reminder?.enabled ?? null, remind_minutes: reminder?.minutesBefore ?? null };
}

interface EventRow extends RemindColumns {
  id: string;
  household_id: string;
  title: string;
  place: string | null;
  type: EventType;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  repeat_rule: string | null;
  member_ids: string[];
  steps: string[];
  remind_days_before: number;
  updated_at: string;
}

const EVENT_COLUMNS = 'id, household_id, title, place, type, starts_at, ends_at, all_day, repeat_rule, member_ids, steps, remind_days_before, remind, remind_minutes, updated_at';

export function toEvent(row: EventRow): CalendarEvent {
  return {
    id: row.id,
    householdId: row.household_id,
    title: row.title,
    place: row.place,
    type: row.type,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day,
    repeatRule: row.repeat_rule,
    memberIds: row.member_ids ?? [],
    steps: row.steps ?? [],
    remindDaysBefore: row.remind_days_before,
    reminder: toReminder(row),
    updatedAt: row.updated_at,
  };
}

function eventRow(input: EventInput) {
  return {
    title: input.title,
    place: input.place ?? null,
    type: input.type,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    all_day: input.allDay,
    repeat_rule: input.repeatRule,
    member_ids: input.memberIds,
    steps: input.steps ?? [],
    remind_days_before: input.remindDaysBefore,
    ...remindColumns(input.reminder),
  };
}

interface JobRow {
  id: string;
  household_id: string;
  member_id: string;
  name: string;
  kind: Job['kind'];
  work_type: Job['workType'];
  pay_type: Job['payType'];
  base_rate: number | string;
  currency: string;
  pay_cycle: Job['payCycle'];
  pay_cycle_anchor: string | null;
  colour: string;
}

const JOB_COLUMNS = 'id, household_id, member_id, name, kind, work_type, pay_type, base_rate, currency, pay_cycle, pay_cycle_anchor, colour';

export function toJob(row: JobRow): Job {
  return {
    id: row.id,
    householdId: row.household_id,
    memberId: row.member_id,
    name: row.name,
    kind: row.kind,
    workType: row.work_type,
    payType: row.pay_type,
    baseRate: Number(row.base_rate),
    currency: row.currency,
    payCycle: row.pay_cycle,
    payCycleAnchor: row.pay_cycle_anchor,
    colour: row.colour,
  };
}

function jobRow(input: JobInput) {
  return {
    name: input.name.trim(),
    kind: input.kind,
    work_type: input.workType,
    pay_type: input.payType,
    base_rate: input.baseRate,
    currency: input.currency,
    pay_cycle: input.payCycle,
    pay_cycle_anchor: input.payCycleAnchor,
    colour: input.colour,
  };
}

interface WorkRow {
  id: string;
  job_id: string;
  member_id: string;
  kind: WorkEntry['kind'];
  starts_at: string;
  ends_at: string;
  break_minutes: number;
  fixed_amount: number | string | null;
  status: WorkEntry['status'];
  notes: string | null;
  regular_shift_id: string | null;
  regular_on: string | null;
  edited: boolean;
  off: WorkEntry['off'];
  time_off_id: string | null;
}

const WORK_COLUMNS = 'id, job_id, member_id, kind, starts_at, ends_at, break_minutes, fixed_amount, status, notes, regular_shift_id, regular_on, edited, off, time_off_id';

export function toWorkEntry(row: WorkRow): WorkEntry {
  return {
    id: row.id,
    jobId: row.job_id,
    memberId: row.member_id,
    kind: row.kind,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    breakMinutes: row.break_minutes,
    fixedAmount: row.fixed_amount === null ? null : Number(row.fixed_amount),
    status: row.status,
    notes: row.notes,
    regularShiftId: row.regular_shift_id,
    regularOn: row.regular_on,
    edited: row.edited,
    off: row.off,
    timeOffId: row.time_off_id,
  };
}

interface RegularShiftRow {
  id: string;
  job_id: string;
  member_id: string;
  kind: WorkEntry['kind'];
  days_of_week: number[];
  every_weeks: number;
  starts_on: string;
  ends_on: string | null;
  start_time: string;
  end_time: string;
  break_minutes: number;
  public_holidays: RegularShift['publicHolidays'];
  skipped: string[];
  roster: string | null;
  afternoon_start: string | null;
  afternoon_end: string | null;
  night_start: string | null;
  night_end: string | null;
}

const REGULAR_SHIFT_COLUMNS =
  'id, job_id, member_id, kind, days_of_week, every_weeks, starts_on, ends_on, start_time, end_time, break_minutes, public_holidays, skipped, roster, afternoon_start, afternoon_end, night_start, night_end';

export function toRegularShift(row: RegularShiftRow): RegularShift {
  return {
    id: row.id,
    jobId: row.job_id,
    memberId: row.member_id,
    kind: row.kind,
    daysOfWeek: row.days_of_week,
    everyWeeks: row.every_weeks,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    startTime: row.start_time.slice(0, 5),
    endTime: row.end_time.slice(0, 5),
    breakMinutes: row.break_minutes,
    publicHolidays: row.public_holidays,
    skipped: row.skipped,
    roster: row.roster === null ? null : { cycle: row.roster, times: rosterTimes(row, row.roster) },
  };
}

/** Day shifts use the row's own start and end. */
function rosterTimes(row: RegularShiftRow, cycle: string): Roster['times'] {
  const columns: Record<RosterShift, [string | null, string | null]> = {
    D: [row.start_time, row.end_time],
    A: [row.afternoon_start, row.afternoon_end],
    N: [row.night_start, row.night_end],
  };
  return Object.fromEntries(shiftsIn(cycle).map((kind) => [kind, { start: columns[kind][0]!.slice(0, 5), end: columns[kind][1]!.slice(0, 5) }]));
}

function regularShiftRow(input: RegularShiftInput) {
  return {
    job_id: input.jobId,
    kind: input.kind,
    days_of_week: input.daysOfWeek,
    every_weeks: input.everyWeeks,
    starts_on: input.startsOn,
    ends_on: input.endsOn,
    start_time: input.startTime,
    end_time: input.endTime,
    break_minutes: input.breakMinutes,
    public_holidays: input.publicHolidays,
    roster: input.roster?.cycle ?? null,
    afternoon_start: input.roster?.times.A?.start ?? null,
    afternoon_end: input.roster?.times.A?.end ?? null,
    night_start: input.roster?.times.N?.start ?? null,
    night_end: input.roster?.times.N?.end ?? null,
  };
}

interface TimeOffRow {
  id: string;
  member_id: string;
  kind: TimeOff['kind'];
  title: string | null;
  starts_on: string;
  ends_on: string;
}

function toFamilyTimeOff(row: TimeOffRow): FamilyTimeOff {
  return { id: row.id, memberId: row.member_id, kind: row.kind, title: row.title, startsOn: row.starts_on, endsOn: row.ends_on };
}

function timeOffRow(input: TimeOffInput) {
  return { kind: input.kind, title: input.title, starts_on: input.startsOn, ends_on: input.endsOn, paid: input.paid };
}

function workRow(input: WorkEntryInput) {
  return {
    job_id: input.jobId,
    kind: input.kind,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    break_minutes: input.breakMinutes,
    fixed_amount: input.fixedAmount,
    status: input.status,
    notes: input.notes,
  };
}

interface ChallengeRow {
  id: string;
  title: string;
  goal_minutes: number;
  starts_on: string;
  ends_on: string;
  challenge_minutes: { id: string; member_id: string; on_date: string; minutes: number; source: ChallengeMinutes['source'] }[];
}

const CHALLENGE_COLUMNS =
  'id, title, goal_minutes, starts_on, ends_on, challenge_minutes (id, member_id, on_date, minutes, source)';

export function toChallenge(row: ChallengeRow): Challenge {
  return {
    id: row.id,
    title: row.title,
    goalMinutes: row.goal_minutes,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    minutes: row.challenge_minutes.map((m) => ({
      id: m.id,
      memberId: m.member_id,
      onDate: m.on_date,
      minutes: m.minutes,
      source: m.source,
    })),
  };
}

interface WorkoutRow {
  id: string;
  member_id: string;
  title: string;
  starts_at: string;
  ends_at: string;
  done_at: string | null;
}

const WORKOUT_COLUMNS = 'id, member_id, title, starts_at, ends_at, done_at';

export function toWorkout(row: WorkoutRow): Workout {
  return {
    id: row.id,
    memberId: row.member_id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    doneAt: row.done_at,
  };
}

interface PlanRow {
  plan: PlanId;
  free_access_until: string | null;
  promo_plan: PlanId | null;
  promo_starts_at: string | null;
  promo_ends_at: string | null;
}

interface SubscriptionRow {
  plan: PlanId;
  status: 'trialing' | 'active';
  trial_ends_at: string | null;
  current_period_ends_at: string | null;
}

const MEMBER_COLUMNS =
  'id, household_id, user_id, name, kind, colour, emoji, birthday, brief_time, brief_enabled, evening_brief_time, reminders_enabled, reminder_minutes, access, can_people, can_calendar, can_schedules, can_routines, can_tasks, can_shopping, can_work_times';

export function toMember(row: MemberRow): Member {
  return {
    id: row.id,
    householdId: row.household_id,
    userId: row.user_id,
    name: row.name,
    kind: row.kind,
    colour: row.colour,
    emoji: row.emoji,
    birthday: row.birthday,
    briefTime: row.brief_time.slice(0, 5),
    briefEnabled: row.brief_enabled,
    eveningBriefTime: row.evening_brief_time?.slice(0, 5) ?? null,
    remindersEnabled: row.reminders_enabled,
    reminderMinutes: row.reminder_minutes,
    access: row.access,
    permissions: {
      people: row.can_people,
      calendar: row.can_calendar,
      schedules: row.can_schedules,
      routines: row.can_routines,
      tasks: row.can_tasks,
      shopping: row.can_shopping,
      workTimes: row.can_work_times,
    },
  };
}

function toHousehold(row: HouseholdRow): Household {
  return {
    id: row.id,
    name: row.name,
    timeZone: row.time_zone,
    state: row.state,
    country: row.country,
    primaryUserId: row.primary_user_id ?? null,
  };
}

function toRow(patch: MemberPatch): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name.trim();
  if (patch.kind !== undefined) row.kind = patch.kind;
  if (patch.colour !== undefined) row.colour = patch.colour;
  if (patch.emoji !== undefined) row.emoji = patch.emoji;
  if (patch.birthday !== undefined) row.birthday = patch.birthday;
  if (patch.briefTime !== undefined) row.brief_time = patch.briefTime;
  if (patch.briefEnabled !== undefined) row.brief_enabled = patch.briefEnabled;
  if (patch.eveningBriefTime !== undefined) row.evening_brief_time = patch.eveningBriefTime;
  if (patch.remindersEnabled !== undefined) row.reminders_enabled = patch.remindersEnabled;
  if (patch.reminderMinutes !== undefined) row.reminder_minutes = patch.reminderMinutes;
  return row;
}

/** Turns database errors into words a person can act on. */
export function friendly(error: PostgrestError | { message: string; code?: string }): FriendlyError {
  const message = error.message ?? '';
  if (/allows up to/.test(message)) return new FriendlyError(`${message.replace(/\.$/, '')}. Plus and Pro allow more.`);
  // The database's own checks explain themselves ("You have already used a promo code"), so show those as they are.
  if (writtenForPeople(error) || /invite code/.test(message)) return new FriendlyError(message);
  if (error.code === '23514') return new FriendlyError('Check the details and try again.');
  if (error.code === '42501') {
    return new FriendlyError('You don’t have permission to do that. The primary account holder can change this in Manage users.');
  }
  return new FriendlyError('Something went wrong. Check your connection and try again.');
}

/** True when an address holds something that can't be an id, so there is nothing to find. */
const isBadId = (error: { code?: string }) => error.code === '22P02';

const DELETED = 'Someone deleted this, so it can’t be changed any more.';

// Error codes that Kinroot's own database checks raise, each with a message written for the person using the app.
const SERVER_CHECK_CODES = new Set(['P0001', 'P0002', '23514', '42501', '23505', '54000']);

/** True for a message one of Kinroot's own database checks wrote, as opposed to a raw Postgres error. */
export function writtenForPeople(error: { message?: string; code?: string }): boolean {
  const message = (error.message ?? '').trim();
  if (!error.code || !SERVER_CHECK_CODES.has(error.code)) return false;
  if (!/^[A-Z]/.test(message) || message.length > 200) return false;
  return !/violates|row-level security|relation |column |constraint|duplicate key|null value|syntax|permission denied|function |operator |invalid input/i.test(message);
}

export function createSupabaseRepo(client: SupabaseClient): HouseholdRepo {
  /** Changes one row, unless `seen` is given and the row has changed since then. */
  async function change<Row extends { updated_at: string }, T extends { updatedAt?: string }>(
    source: { table: string; columns: string; read(row: Row): T },
    id: string,
    row: object,
    seen: string | undefined,
  ): Promise<T> {
    let query = client.from(source.table).update(row).eq('id', id);
    if (seen) query = query.eq('updated_at', seen);
    const { data, error } = await query.select(source.columns).maybeSingle();
    if (error) throw friendly(error);
    if (data) return source.read(data as unknown as Row);
    // Nothing matched: it was changed, deleted, or isn't this person's to change.
    const now = await client.from(source.table).select(source.columns).eq('id', id).maybeSingle();
    if (now.error) throw friendly(now.error);
    if (!now.data) throw new FriendlyError(DELETED);
    const latest = now.data as unknown as Row;
    if (seen && latest.updated_at !== seen) throw new ChangedError(source.read(latest));
    throw friendly({ message: '', code: '42501' });
  }

  return {
    async myHousehold() {
      const { data: auth, error: authError } = await client.auth.getUser();
      // Null means "no household yet" and opens the set-up page, so a failed check must not look like that.
      if (authError && !isAuthSessionMissingError(authError)) throw friendly(authError);
      if (!auth.user) return null;
      const { data, error } = await client
        .from('members')
        .select(`${MEMBER_COLUMNS}, households (id, name, time_zone, state, country, primary_user_id)`)
        .eq('user_id', auth.user.id)
        .is('archived_at', null)
        .order('created_at')
        .limit(1)
        .maybeSingle();
      if (error) throw friendly(error);
      if (!data) return null;
      const row = data as unknown as MemberRow & { households: HouseholdRow };
      const household = toHousehold(row.households);
      const me = toMember(row);
      // The database always lets the primary account holder do everything.
      if (household.primaryUserId === me.userId) me.permissions = ACCESS_PRESETS.full;
      return { household, me };
    },

    async createHousehold(input) {
      const { data, error } = await client.rpc('create_household', {
        household_name: input.name.trim(),
        display_name: input.displayName.trim(),
        tz: input.timeZone,
        household_state: input.state,
        household_country: input.country,
      });
      if (error) throw friendly(error);
      return data as string;
    },

    async joinHousehold(code, displayName) {
      const { data, error } = await client.rpc('join_household', {
        invite_code: normaliseInviteCode(code),
        display_name: displayName.trim(),
      });
      if (error) throw friendly(error);
      // The database answers null, not an error, so it can count wrong tries.
      if (!data) throw new FriendlyError('This invite code is not valid or has expired.');
      return data as string;
    },

    async listMembers(householdId) {
      const { data, error } = await client
        .from('members')
        .select(MEMBER_COLUMNS)
        .eq('household_id', householdId)
        .is('archived_at', null)
        .order('created_at');
      if (error) throw friendly(error);
      return (data as MemberRow[]).map(toMember);
    },

    async addDependent(householdId, input) {
      const { data, error } = await client
        .from('members')
        .insert({
          household_id: householdId,
          name: input.name.trim(),
          kind: input.kind,
          colour: input.colour,
          emoji: input.emoji ?? null,
          birthday: input.birthday,
        })
        .select(MEMBER_COLUMNS)
        .single();
      if (error) throw friendly(error);
      return toMember(data as MemberRow);
    },

    async updateMember(id, patch) {
      const { data, error } = await client
        .from('members')
        .update(toRow(patch))
        .eq('id', id)
        .select(MEMBER_COLUMNS)
        .single();
      if (error) throw friendly(error);
      return toMember(data as MemberRow);
    },

    async removeMember(id) {
      const { error } = await client
        .from('members')
        .update({ archived_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw friendly(error);
    },

    async createInvite(householdId, kind, memberId, options = {}) {
      const { data, error } = await client
        .from('household_invites')
        .insert({
          household_id: householdId,
          kind,
          member_id: memberId ?? null,
          access: options.access ?? 'family',
          email: options.email ?? null,
        })
        .select('code')
        .single();
      if (error) throw friendly(error);
      return (data as { code: string }).code;
    },

    async inviteRoom(householdId) {
      const { data, error } = await client.rpc('invite_room', { hid: householdId });
      if (error) throw friendly(error);
      const row = (data as { adults: boolean; teens: boolean }[] | null)?.[0];
      return { adults: row?.adults === true, teens: row?.teens === true };
    },

    async howILeft() {
      const { data: auth } = await client.auth.getSession();
      if (!auth.session) return null;
      const { data, error } = await client
        .from('members')
        .select('left_by_choice')
        .eq('user_id', auth.session.user.id)
        .not('archived_at', 'is', null)
        .order('archived_at', { ascending: false })
        .limit(1);
      if (error) throw friendly(error);
      const last = (data as { left_by_choice: boolean }[])[0];
      return last ? (last.left_by_choice ? 'left' : 'removed') : null;
    },

    async leaveHousehold(householdId) {
      const { error } = await client.rpc('leave_household', { hid: householdId });
      if (error) throw friendly(error);
    },

    async peopleOnMyPlans(householdId) {
      const { data, error } = await client.rpc('people_on_my_plans', { hid: householdId });
      if (error) throw friendly(error);
      return data as PersonName[];
    },

    async myInvites() {
      const { data, error } = await client.rpc('my_invites');
      if (error) throw friendly(error);
      return ((data ?? []) as EmailInviteRow[]).map((r) => ({
        id: r.id,
        householdName: r.household_name,
        invitedBy: r.invited_by,
        kind: r.kind,
        access: r.access,
        expiresAt: r.expires_at,
      }));
    },

    async acceptEmailInvite(inviteId, displayName) {
      const { data, error } = await client.rpc('accept_email_invite', {
        invite_id: inviteId,
        display_name: displayName.trim(),
      });
      if (error) throw friendly(error);
      return data as string;
    },

    async setMemberPermissions(memberId, permissions) {
      const access = matchingAccess(permissions);
      const { error } = await client
        .from('members')
        .update({
          ...(access ? { access } : {}),
          can_people: permissions.people,
          can_calendar: permissions.calendar,
          can_schedules: permissions.schedules,
          can_routines: permissions.routines,
          can_tasks: permissions.tasks,
          can_shopping: permissions.shopping,
          can_work_times: permissions.workTimes,
        })
        .eq('id', memberId);
      if (error) throw friendly(error);
    },

    async transferPrimary(memberId) {
      const { error } = await client.rpc('transfer_primary', { new_primary_member: memberId });
      if (error) throw friendly(error);
    },

    async listEvents(householdId, from, to) {
      const fromIso = from.toISOString();
      const { data, error } = await client
        .from('events')
        .select(EVENT_COLUMNS)
        .eq('household_id', householdId)
        .lt('starts_at', to.toISOString())
        // One-off events that start or run into the window, plus every repeating event.
        .or(`repeat_rule.not.is.null,starts_at.gte.${fromIso},ends_at.gt.${fromIso},all_day.eq.true`)
        .order('starts_at');
      if (error) throw friendly(error);
      return (data as EventRow[]).map(toEvent);
    },

    async busyBlocks(householdId, from, to) {
      const { data, error } = await client.rpc('household_busy_blocks', {
        hid: householdId,
        from_ts: from.toISOString(),
        to_ts: to.toISOString(),
      });
      if (error) throw friendly(error);
      return (data as { member_id: string; starts_at: string; ends_at: string; colour: string }[]).map((b) => ({
        memberId: b.member_id,
        startsAt: b.starts_at,
        endsAt: b.ends_at,
        colour: b.colour,
      }));
    },

    async getEvent(id) {
      const { data, error } = await client.from('events').select(EVENT_COLUMNS).eq('id', id).maybeSingle();
      if (error && !isBadId(error)) throw friendly(error);
      return data ? toEvent(data as EventRow) : null;
    },

    async createEvent(householdId, input) {
      const { data, error } = await client
        .from('events')
        .insert({ household_id: householdId, ...eventRow(input) })
        .select(EVENT_COLUMNS)
        .single();
      if (error) throw friendly(error);
      return toEvent(data as EventRow);
    },

    async updateEvent(id, input, seen) {
      return change({ table: 'events', columns: EVENT_COLUMNS, read: toEvent }, id, eventRow(input), seen);
    },

    async deleteEvent(id) {
      const { error } = await client.from('events').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async myPlan() {
      return (await this.planDetails()).plan;
    },

    async planDetails() {
      // The server works out the plan: launch offer, subscription, promo code or Family plan.
      const { data, error } = await client.rpc('my_plan');
      if (error) throw friendly(error);
      const row = (data as PlanRow[] | null)?.[0];
      return {
        plan: (row?.plan ?? 'free') as PlanId,
        freeAccessUntil: row?.free_access_until ?? null,
        promo:
          row?.promo_plan && row.promo_starts_at && row.promo_ends_at
            ? { plan: row.promo_plan, startsAt: row.promo_starts_at, endsAt: row.promo_ends_at }
            : null,
      };
    },

    async mySubscription() {
      // Row-level security returns only the person's own row.
      const { data, error } = await client
        .from('subscriptions')
        .select('plan, status, trial_ends_at, current_period_ends_at')
        .in('status', ['trialing', 'active'])
        .maybeSingle();
      if (error) throw friendly(error);
      const row = data as SubscriptionRow | null;
      return row
        ? {
            plan: row.plan,
            status: row.status,
            endsAt: row.status === 'trialing' ? (row.trial_ends_at ?? row.current_period_ends_at) : row.current_period_ends_at,
          }
        : null;
    },

    async redeemPromoCode(code) {
      const { data, error } = await client.rpc('redeem_promo_code', { code });
      if (error) throw friendly(error);
      const row = (data as { plan: PlanId; plan_starts_at: string; plan_ends_at: string }[] | null)?.[0];
      return row ? { plan: row.plan, startsAt: row.plan_starts_at, endsAt: row.plan_ends_at } : null;
    },

    async accountDeletionPreview() {
      const { data, error } = await client.rpc('account_deletion_preview');
      if (error) throw friendly(error);
      return ((data ?? []) as DeletionPreviewRow[]).map((r) => ({
        householdId: r.household_id,
        householdName: r.household_name,
        deletesHousehold: r.deletes_household,
        otherAdults: r.other_adults,
        teensWithLogin: r.teens_with_login,
        dependents: r.dependents,
      }));
    },

    async deleteMyAccount() {
      const { error } = await client.rpc('delete_my_account');
      if (error) throw friendly(error);
      // The login no longer exists, so only the session on this device is left to clear.
      await client.auth.signOut({ scope: 'local' }).catch(() => undefined);
    },

    async listJobs(memberId, options) {
      let query = client.from('jobs').select(JOB_COLUMNS).eq('member_id', memberId);
      if (!options?.includeArchived) query = query.is('archived_at', null);
      const { data, error } = await query.order('created_at');
      if (error) throw friendly(error);
      return (data as JobRow[]).map(toJob);
    },

    async createJob(householdId, memberId, input) {
      const { data, error } = await client
        .from('jobs')
        .insert({ household_id: householdId, member_id: memberId, ...jobRow(input) })
        .select(JOB_COLUMNS)
        .single();
      if (error) throw friendly(error);
      return toJob(data as JobRow);
    },

    async updateJob(id, input) {
      const { data, error } = await client.from('jobs').update(jobRow(input)).eq('id', id).select(JOB_COLUMNS).single();
      if (error) throw friendly(error);
      return toJob(data as JobRow);
    },

    async archiveJob(id) {
      const { error } = await client.from('jobs').update({ archived_at: new Date().toISOString() }).eq('id', id);
      if (error) throw friendly(error);
    },

    async listWorkEntries(memberId, from, to) {
      const { data, error } = await client
        .from('work_entries')
        .select(WORK_COLUMNS)
        .eq('member_id', memberId)
        .lt('starts_at', to.toISOString())
        .gt('ends_at', from.toISOString())
        .order('starts_at');
      if (error) throw friendly(error);
      return (data as WorkRow[]).map(toWorkEntry);
    },

    async createWorkEntries(householdId, memberId, inputs) {
      if (inputs.length === 0) return [];
      const { data, error } = await client
        .from('work_entries')
        .insert(inputs.map((input) => ({ household_id: householdId, member_id: memberId, ...workRow(input) })))
        .select(WORK_COLUMNS);
      if (error) throw friendly(error);
      return (data as WorkRow[]).map(toWorkEntry);
    },

    async updateWorkEntry(id, input) {
      const { data, error } = await client
        .from('work_entries')
        .update(workRow(input))
        .eq('id', id)
        .select(WORK_COLUMNS)
        .single();
      if (error) throw friendly(error);
      return toWorkEntry(data as WorkRow);
    },

    async deleteWorkEntry(id) {
      const { error } = await client.from('work_entries').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async workAnyway(id) {
      const { error } = await client.from('work_entries').update({ off: null }).eq('id', id);
      if (error) throw friendly(error);
    },

    async listRegularShifts(memberId) {
      const { data, error } = await client
        .from('regular_shifts')
        .select(REGULAR_SHIFT_COLUMNS)
        .eq('member_id', memberId)
        .order('created_at');
      if (error) throw friendly(error);
      return (data as RegularShiftRow[]).map(toRegularShift);
    },

    async saveRegularShift(householdId, memberId, id, input) {
      // The database makes, changes and removes the work entries in the same step.
      const { data, error } = id
        ? await client.from('regular_shifts').update(regularShiftRow(input)).eq('id', id).select('id')
        : await client
            .from('regular_shifts')
            .insert({ household_id: householdId, member_id: memberId, ...regularShiftRow(input) })
            .select('id');
      if (error) throw friendly(error);
      if (data.length === 0) throw new FriendlyError(DELETED);
    },

    async deleteRegularShift(id) {
      const { error } = await client.from('regular_shifts').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async topUpShifts() {
      const { data, error } = await client.rpc('top_up_shifts');
      if (error) throw friendly(error);
      return (data as number | null) ?? 0;
    },

    async listTimeOff(memberId, from) {
      const { data, error } = await client
        .from('time_off')
        .select('id, member_id, kind, title, starts_on, ends_on, paid')
        .eq('member_id', memberId)
        .gte('ends_on', toDateText(from))
        .order('starts_on');
      if (error) throw friendly(error);
      return (data as (TimeOffRow & { paid: boolean })[]).map((row) => ({ ...toFamilyTimeOff(row), paid: row.paid }));
    },

    async saveTimeOff(householdId, memberId, id, input) {
      const { data, error } = id
        ? await client.from('time_off').update(timeOffRow(input)).eq('id', id).select('id')
        : await client.from('time_off').insert({ household_id: householdId, member_id: memberId, ...timeOffRow(input) }).select('id');
      if (error) throw friendly(error);
      if (data.length === 0) throw new FriendlyError(DELETED);
    },

    async deleteTimeOff(id) {
      const { error } = await client.from('time_off').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async householdTimeOff(householdId, from, to) {
      const { data, error } = await client.rpc('household_time_off', {
        hid: householdId,
        from_day: toDateText(from),
        to_day: toDateText(to),
      });
      if (error) throw friendly(error);
      return (data as TimeOffRow[]).map(toFamilyTimeOff);
    },

    async listRateRules(jobIds) {
      const result = new Map<string, RateRule[]>(jobIds.map((id) => [id, []]));
      if (jobIds.length === 0) return result;
      const { data, error } = await client
        .from('rate_rules')
        .select('job_id, kind, multiplier, fixed_rate, night_start, night_end, overtime_after_hours, shift_ends_after, shift_ends_by')
        .in('job_id', jobIds);
      if (error) throw friendly(error);
      for (const row of data as RateRow[]) result.get(row.job_id)?.push(toRateRule(row));
      return result;
    },

    async saveRateRules(jobId, rules) {
      // One database call, so a failed save leaves the old rates as they were.
      const { error } = await client.rpc('save_rate_rules', {
        jid: jobId,
        rules: rules.map((r) => ({
          kind: r.kind,
          multiplier: r.multiplier,
          fixed_rate: r.fixedRate,
          night_start: r.nightStart ?? null,
          night_end: r.nightEnd ?? null,
          overtime_after_hours: r.overtimeAfterHours ?? null,
          shift_ends_after: r.shiftEndsAfter ?? null,
          shift_ends_by: r.shiftEndsBy ?? null,
        })),
      });
      if (error) throw friendly(error);
    },

    async listActivities(householdId) {
      const { data, error } = await client
        .from('activities')
        .select(ACTIVITY_COLUMNS)
        .eq('household_id', householdId)
        .order('starts_at');
      if (error) throw friendly(error);
      return (data as ActivityRow[]).map(toActivity);
    },

    async saveActivity(householdId, id, input, seen) {
      const row = activityRow(input);
      if (id) return change({ table: 'activities', columns: ACTIVITY_COLUMNS, read: toActivity }, id, row, seen);
      const { data, error } = await client
        .from('activities')
        .insert({ household_id: householdId, ...row })
        .select(ACTIVITY_COLUMNS)
        .single();
      if (error) throw friendly(error);
      return toActivity(data as ActivityRow);
    },

    async deleteActivity(id) {
      const { error } = await client.from('activities').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async listReminders(memberId) {
      const { data, error } = await client
        .from('activity_reminders')
        .select('event_id, activity_id, task_id, enabled, minutes_before')
        .eq('member_id', memberId);
      if (error) throw friendly(error);
      return (data as { event_id: string | null; activity_id: string | null; task_id: string | null; enabled: boolean; minutes_before: number | null }[]).map((r) => ({
        eventId: r.event_id,
        activityId: r.activity_id,
        taskId: r.task_id,
        enabled: r.enabled,
        minutesBefore: r.minutes_before,
      }));
    },

    async setReminder(householdId, memberId, target, setting) {
      const { column, id } =
        'eventId' in target
          ? { column: 'event_id', id: target.eventId }
          : 'activityId' in target
            ? { column: 'activity_id', id: target.activityId }
            : { column: 'task_id', id: target.taskId };
      const { error } = await client.from('activity_reminders').upsert(
        { household_id: householdId, member_id: memberId, [column]: id, enabled: setting.enabled, minutes_before: setting.minutesBefore },
        { onConflict: `member_id,${column}` },
      );
      if (error) throw friendly(error);
    },

    async listRoutines(householdId) {
      const { data, error } = await client
        .from('routines')
        .select('id, household_id, member_id, name, days_of_week, active, updated_at, routine_items (id, at_time, title, helper_member_id, sort_order)')
        .eq('household_id', householdId)
        .order('created_at');
      if (error) throw friendly(error);
      return (data as RoutineRow[]).map(toRoutine);
    },

    async saveRoutine(householdId, id, input, seen) {
      // One database call, so a failed save leaves the old steps as they were.
      const { data, error } = await client.rpc('save_routine', {
        hid: householdId,
        rid: id,
        mid: input.memberId,
        routine_name: input.name,
        days: input.daysOfWeek,
        steps: input.items.map((item) => ({
          id: item.id ?? null,
          at_time: item.atTime,
          title: item.title,
          helper_member_id: item.helperMemberId,
        })),
        seen: seen ?? null,
      });
      if (error) throw friendly(error);
      // Null when someone else saved it since `seen`.
      const routineId = data as string | null;
      const saved = (await this.listRoutines(householdId)).find((r) => r.id === (routineId ?? id));
      if (!saved) throw new FriendlyError(DELETED);
      if (!routineId) throw new ChangedError(saved);
      return saved;
    },

    async deleteRoutine(id) {
      const { error } = await client.from('routines').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async listRoutineChecks(householdId, onDate) {
      const { data, error } = await client
        .from('routine_checks')
        .select('routine_item_id, on_date, done_by')
        .eq('household_id', householdId)
        .eq('on_date', onDate);
      if (error) throw friendly(error);
      return (data as { routine_item_id: string; on_date: string; done_by: string | null }[]).map((c) => ({
        routineItemId: c.routine_item_id,
        onDate: c.on_date,
        doneBy: c.done_by,
      }));
    },

    async setRoutineCheck(householdId, itemId, onDate, done, doneBy) {
      const { error } = done
        ? await client
            .from('routine_checks')
            .upsert(
              { household_id: householdId, routine_item_id: itemId, on_date: onDate, done_by: doneBy },
              { onConflict: 'routine_item_id,on_date' },
            )
        : await client.from('routine_checks').delete().eq('routine_item_id', itemId).eq('on_date', onDate);
      if (error) throw friendly(error);
    },

    async listPlanChecks(householdId, from, to) {
      const { data, error } = await client
        .from('plan_checks')
        .select('event_id, activity_id, on_date, step, done_by')
        .eq('household_id', householdId)
        .gte('on_date', toDateText(from))
        .lt('on_date', toDateText(to));
      if (error) throw friendly(error);
      return (data as { event_id: string | null; activity_id: string | null; on_date: string; step: string; done_by: string | null }[]).map((c) => ({
        eventId: c.event_id,
        activityId: c.activity_id,
        onDate: c.on_date,
        step: c.step,
        doneBy: c.done_by,
      }));
    },

    async setPlanCheck(householdId, target, onDate, step, done) {
      const plan = 'eventId' in target ? { event_id: target.eventId } : { activity_id: target.activityId };
      // The server fills in who ticked it.
      const { error } = done
        ? await client
            .from('plan_checks')
            .upsert(
              { household_id: householdId, ...plan, on_date: onDate, step },
              { onConflict: `${Object.keys(plan)[0]},on_date,step`, ignoreDuplicates: true },
            )
        : await client.from('plan_checks').delete().match({ ...plan, on_date: onDate, step });
      if (error) throw friendly(error);
    },

    async listTasks(householdId) {
      const doneSince = new Date(Date.now() - DONE_TASK_DAYS * 86_400_000).toISOString();
      const { data, error } = await client
        .from('tasks')
        .select(TASK_COLUMNS)
        .eq('household_id', householdId)
        .or(`done_at.is.null,done_at.gte.${doneSince}`);
      if (error) throw friendly(error);
      return (data as TaskRow[]).map(toTask);
    },

    async saveTask(householdId, id, input, seen) {
      const row = {
        title: input.title,
        notes: input.notes,
        due_on: input.dueOn,
        due_time: input.dueTime,
        member_ids: input.memberIds,
        is_private: !!input.isPrivate,
        ...remindColumns(input.reminder),
      };
      if (id) return change({ table: 'tasks', columns: TASK_COLUMNS, read: toTask }, id, row, seen);
      const { data, error } = await client
        .from('tasks')
        .insert({ household_id: householdId, ...row })
        .select(TASK_COLUMNS)
        .single();
      if (error) throw friendly(error);
      return toTask(data as TaskRow);
    },

    async setTaskDone(id, done) {
      // The server fills in who ticked it and when.
      const { error } = await client
        .from('tasks')
        .update({ done_at: done ? new Date().toISOString() : null })
        .eq('id', id);
      if (error) throw friendly(error);
    },

    async deleteTask(id) {
      const { error } = await client.from('tasks').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async listNotices(memberId) {
      const { data, error } = await client
        .from('notifications')
        .select('id, title, body, taskId:data->>taskId')
        .eq('member_id', memberId)
        .is('read_at', null)
        .order('created_at', { ascending: false })
        .limit(20);
      if (error) throw friendly(error);
      return data as Notice[];
    },

    async markNoticesRead(ids) {
      const { error } = await client.from('notifications').update({ read_at: new Date().toISOString() }).in('id', ids);
      if (error) throw friendly(error);
    },

    async getHealthSettings(memberId) {
      const { data, error } = await client
        .from('health_settings')
        .select('bedtime, sleep_minutes, mute_while_asleep')
        .eq('member_id', memberId)
        .maybeSingle();
      if (error) throw friendly(error);
      if (!data) return null;
      const row = data as { bedtime: string; sleep_minutes: number; mute_while_asleep: boolean };
      return { bedtime: row.bedtime.slice(0, 5), sleepMinutes: row.sleep_minutes, muteWhileAsleep: row.mute_while_asleep };
    },

    async saveHealthSettings(householdId, memberId, settings) {
      const { error } = await client.from('health_settings').upsert({
        member_id: memberId,
        household_id: householdId,
        bedtime: settings.bedtime,
        sleep_minutes: settings.sleepMinutes,
        mute_while_asleep: settings.muteWhileAsleep,
      });
      if (error) throw friendly(error);
    },

    async deleteHealthData(memberId) {
      // Everything else in My Health goes with this row.
      const { error } = await client.from('health_settings').delete().eq('member_id', memberId);
      if (error) throw friendly(error);
    },

    async listWorkouts(memberId, from, to) {
      const { data, error } = await client
        .from('workouts')
        .select(WORKOUT_COLUMNS)
        .eq('member_id', memberId)
        .lt('starts_at', to.toISOString())
        .gt('ends_at', from.toISOString())
        .order('starts_at');
      if (error) throw friendly(error);
      return (data as WorkoutRow[]).map(toWorkout);
    },

    async getWorkout(id) {
      const { data, error } = await client.from('workouts').select(WORKOUT_COLUMNS).eq('id', id).maybeSingle();
      if (error && !isBadId(error)) throw friendly(error);
      return data ? toWorkout(data as WorkoutRow) : null;
    },

    async saveWorkout(householdId, memberId, id, input) {
      const row = { title: input.title, starts_at: input.startsAt, ends_at: input.endsAt, done_at: input.doneAt };
      const { data, error } = id
        ? await client.from('workouts').update(row).eq('id', id).select(WORKOUT_COLUMNS).single()
        : await client
            .from('workouts')
            .insert({ ...row, household_id: householdId, member_id: memberId })
            .select(WORKOUT_COLUMNS)
            .single();
      if (error) throw friendly(error);
      return toWorkout(data as WorkoutRow);
    },

    async deleteWorkout(id) {
      const { error } = await client.from('workouts').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async getHealthDay(memberId, onDate) {
      const [energy, habits] = await Promise.all([
        client.from('energy_checks').select('level').eq('member_id', memberId).eq('on_date', onDate).maybeSingle(),
        client.from('habit_checks').select('habit').eq('member_id', memberId).eq('on_date', onDate),
      ]);
      if (energy.error) throw friendly(energy.error);
      if (habits.error) throw friendly(habits.error);
      return {
        energy: (energy.data as { level: EnergyLevel } | null)?.level ?? null,
        habits: (habits.data as { habit: Habit }[]).map((h) => h.habit),
      };
    },

    async setEnergy(householdId, memberId, onDate, energy) {
      const { error } = energy
        ? await client
            .from('energy_checks')
            .upsert({ household_id: householdId, member_id: memberId, on_date: onDate, level: energy }, { onConflict: 'member_id,on_date' })
        : await client.from('energy_checks').delete().eq('member_id', memberId).eq('on_date', onDate);
      if (error) throw friendly(error);
    },

    async listChallenges(householdId, endingFrom) {
      const { data, error } = await client
        .from('challenges')
        .select(CHALLENGE_COLUMNS)
        .eq('household_id', householdId)
        .gte('ends_on', endingFrom)
        .order('ends_on');
      if (error) throw friendly(error);
      return (data as ChallengeRow[]).map(toChallenge);
    },

    async saveChallenge(householdId, createdBy, id, input) {
      const row = { title: input.title, goal_minutes: input.goalMinutes, starts_on: input.startsOn, ends_on: input.endsOn };
      const { error } = id
        ? await client.from('challenges').update(row).eq('id', id)
        : await client.from('challenges').insert({ ...row, household_id: householdId, created_by: createdBy });
      if (error) throw friendly(error);
    },

    async deleteChallenge(id) {
      const { error } = await client.from('challenges').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async addChallengeMinutes(input) {
      const { error } = await client.from('challenge_minutes').insert({
        household_id: input.householdId,
        challenge_id: input.challengeId,
        member_id: input.memberId,
        added_by: input.addedBy,
        on_date: input.onDate,
        minutes: input.minutes,
      });
      if (error) throw friendly(error);
    },

    async deleteChallengeMinutes(id) {
      const { error } = await client.from('challenge_minutes').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async setAutoMinutes(challengeId, memberId, onDate, minutes) {
      const { error } = await client.rpc('set_auto_minutes', { cid: challengeId, mid: memberId, day: onDate, amount: minutes });
      if (error) throw friendly(error);
    },

    async setHabit(householdId, memberId, onDate, habit, done) {
      const { error } = done
        ? await client
            .from('habit_checks')
            .upsert({ household_id: householdId, member_id: memberId, on_date: onDate, habit }, { onConflict: 'member_id,on_date,habit' })
        : await client.from('habit_checks').delete().eq('member_id', memberId).eq('on_date', onDate).eq('habit', habit);
      if (error) throw friendly(error);
    },

    async saveQuietWindows(memberId, windows) {
      const { error } = await client.rpc('set_quiet_windows', {
        mid: memberId,
        windows: windows.map((w) => ({ starts_at: w.start.toISOString(), ends_at: w.end.toISOString() })),
      });
      if (error) throw friendly(error);
    },

    async listShoppingLists(householdId) {
      const { data, error } = await client
        .from('shopping_lists')
        .select('id, name, store, quick_picks')
        .eq('household_id', householdId)
        .order('created_at');
      if (error) throw friendly(error);
      return (data as { id: string; name: string; store: string | null; quick_picks: string[] | null }[]).map(({ quick_picks, ...list }) => ({ ...list, quickPicks: quick_picks }));
    },

    async setQuickPicks(listId, picks) {
      const { error } = await client.from('shopping_lists').update({ quick_picks: picks }).eq('id', listId);
      if (error) throw friendly(error);
    },

    async listShoppingItems(listId) {
      const { data, error } = await client.from('shopping_items').select(SHOPPING_COLUMNS).eq('list_id', listId);
      if (error) throw friendly(error);
      return (data as ShoppingRow[]).map(toShoppingItem);
    },

    async addShoppingItem(householdId, listId, input, addedBy) {
      const { data, error } = await client
        .from('shopping_items')
        .insert({ household_id: householdId, list_id: listId, name: input.name.trim(), quantity: input.quantity, aisle: input.aisle, added_by: addedBy })
        .select(SHOPPING_COLUMNS)
        .single();
      if (error) throw friendly(error);
      return toShoppingItem(data as ShoppingRow);
    },

    async setShoppingItemChecked(id, checked, by) {
      const { error } = await client
        .from('shopping_items')
        .update({ checked_at: checked ? new Date().toISOString() : null, checked_by: checked ? by : null })
        .eq('id', id);
      if (error) throw friendly(error);
    },

    async setShoppingItemQuantity(id, quantity) {
      const { error } = await client.from('shopping_items').update({ quantity }).eq('id', id);
      if (error) throw friendly(error);
    },

    async deleteShoppingItem(id) {
      const { error } = await client.from('shopping_items').delete().eq('id', id);
      if (error) throw friendly(error);
    },

    async listUsualItems(householdId) {
      const { data, error } = await client
        .from('usual_items')
        .select('name, times, last_at')
        .eq('household_id', householdId)
        .gte('times', 2)
        .order('times', { ascending: false })
        .order('last_at', { ascending: false })
        .limit(40);
      if (error) throw friendly(error);
      return (data as { name: string; times: number; last_at: string }[]).map((u) => ({ name: u.name, times: u.times, lastAt: u.last_at }));
    },

    async clearCheckedItems(listId) {
      const { error } = await client.from('shopping_items').delete().eq('list_id', listId).not('checked_at', 'is', null);
      if (error) throw friendly(error);
    },

    async listPublicHolidays(country, state, from, to) {
      let query = client
        .from('public_holidays')
        .select('on_date')
        .eq('country', country)
        .gte('on_date', toDay(from))
        .lt('on_date', toDay(to));
      query = state ? query.or(`state.is.null,state.eq.${state}`) : query.is('state', null);
      const { data, error } = await query;
      if (error) throw friendly(error);
      return (data as { on_date: string }[]).map((r) => r.on_date);
    },
  };
}

interface ActivityRow extends RemindColumns {
  id: string;
  household_id: string;
  member_id: string;
  title: string;
  place: string | null;
  starts_at: string;
  ends_at: string | null;
  repeat_rule: string | null;
  helper_member_id: string | null;
  notes: string | null;
  steps: string[];
  updated_at: string;
}

const ACTIVITY_COLUMNS = 'id, household_id, member_id, title, place, starts_at, ends_at, repeat_rule, helper_member_id, notes, steps, remind, remind_minutes, updated_at';

export function toActivity(row: ActivityRow): Activity {
  return {
    id: row.id,
    householdId: row.household_id,
    memberId: row.member_id,
    title: row.title,
    place: row.place,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    repeatRule: row.repeat_rule,
    helperMemberId: row.helper_member_id,
    notes: row.notes,
    steps: row.steps ?? [],
    reminder: toReminder(row),
    updatedAt: row.updated_at,
  };
}

function activityRow(input: ActivityInput) {
  return {
    member_id: input.memberId,
    title: input.title,
    place: input.place,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    repeat_rule: input.repeatRule,
    helper_member_id: input.helperMemberId,
    notes: input.notes,
    steps: input.steps ?? [],
    ...remindColumns(input.reminder),
  };
}

const TASK_COLUMNS = 'id, household_id, title, notes, due_on, due_time, member_ids, created_by, done_at, done_by, is_private, remind, remind_minutes, updated_at';

interface TaskRow extends RemindColumns {
  id: string;
  household_id: string;
  title: string;
  notes: string | null;
  due_on: string | null;
  due_time: string | null;
  member_ids: string[];
  created_by: string | null;
  done_at: string | null;
  done_by: string | null;
  is_private: boolean;
  updated_at: string;
}

export function toTask(row: TaskRow): FamilyTask {
  return {
    id: row.id,
    householdId: row.household_id,
    title: row.title,
    notes: row.notes,
    dueOn: row.due_on,
    dueTime: row.due_time?.slice(0, 5) ?? null,
    memberIds: row.member_ids,
    createdBy: row.created_by,
    doneAt: row.done_at,
    doneBy: row.done_by,
    isPrivate: row.is_private,
    reminder: toReminder(row),
    updatedAt: row.updated_at,
  };
}

interface RoutineRow {
  id: string;
  household_id: string;
  member_id: string;
  name: string;
  days_of_week: number[];
  active: boolean;
  updated_at: string;
  routine_items: { id: string; at_time: string | null; title: string; helper_member_id: string | null; sort_order: number }[];
}

export function toRoutine(row: RoutineRow): Routine {
  return {
    id: row.id,
    householdId: row.household_id,
    memberId: row.member_id,
    name: row.name,
    daysOfWeek: row.days_of_week,
    active: row.active,
    updatedAt: row.updated_at,
    items: [...(row.routine_items ?? [])]
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((i) => ({ id: i.id, atTime: i.at_time?.slice(0, 5) ?? null, title: i.title, helperMemberId: i.helper_member_id })),
  };
}

interface ShoppingRow {
  id: string;
  list_id: string;
  name: string;
  quantity: string | null;
  aisle: string | null;
  added_by: string | null;
  checked_at: string | null;
  checked_by: string | null;
  created_at: string;
}

const SHOPPING_COLUMNS = 'id, list_id, name, quantity, aisle, added_by, checked_at, checked_by, created_at';

export function toShoppingItem(row: ShoppingRow): ShoppingItem {
  return {
    id: row.id,
    listId: row.list_id,
    name: row.name,
    quantity: row.quantity,
    aisle: row.aisle,
    addedBy: row.added_by,
    checkedAt: row.checked_at,
    checkedBy: row.checked_by,
    createdAt: row.created_at,
  };
}

interface RateRow {
  job_id: string;
  kind: RateRule['kind'];
  multiplier: number | string | null;
  fixed_rate: number | string | null;
  night_start: string | null;
  night_end: string | null;
  overtime_after_hours: number | string | null;
  shift_ends_after: string | null;
  shift_ends_by: string | null;
}

export function toRateRule(row: RateRow): RateRule {
  const num = (v: number | string | null) => (v === null ? null : Number(v));
  return {
    kind: row.kind,
    multiplier: num(row.multiplier),
    fixedRate: num(row.fixed_rate),
    nightStart: row.night_start?.slice(0, 5) ?? null,
    nightEnd: row.night_end?.slice(0, 5) ?? null,
    overtimeAfterHours: num(row.overtime_after_hours),
    shiftEndsAfter: row.shift_ends_after?.slice(0, 5) ?? null,
    shiftEndsBy: row.shift_ends_by?.slice(0, 5) ?? null,
  };
}

function toDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
