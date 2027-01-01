import type { DeletionPreview } from '@/domain/account';
import type { MemberAccess, Permissions } from '@/domain/access';
import type { EventInput } from '@/domain/eventInput';
import type { PlanCheck, PlanTarget } from '@/domain/planSteps';
import type { Activity, ActivityInput, Routine, RoutineCheck, RoutineInput } from '@/domain/family';
import type { Challenge, ChallengeInput } from '@/domain/challenges';
import type { EnergyLevel, Habit, HealthDay, HealthSettings, Interval, Workout, WorkoutInput } from '@/domain/health';
import type { MemberKind } from '@/domain/members';
import type { RateRule } from '@/domain/pay';
import type { PlanId } from '@/domain/plans';
import type { RegularShift, RegularShiftInput } from '@/domain/regularShifts';
import type { ActivityReminder, ReminderSetting, ReminderTarget } from '@/domain/reminders';
import type { ShoppingItem, ShoppingList, UsualItem } from '@/domain/shopping';
import type { FamilyTask, Notice, TaskInput } from '@/domain/tasks';
import type { FamilyTimeOff, TimeOff, TimeOffInput } from '@/domain/timeOff';
import type { BusyBlock, CalendarEvent } from '@/domain/timeline';
import type { Job, JobInput, WorkEntry, WorkEntryInput } from '@/domain/work';

export interface Household {
  id: string;
  name: string;
  timeZone: string;
  state: string | null;
  country: string;
  /** The primary account holder, who sets everyone's access. */
  primaryUserId: string | null;
}

export interface Member {
  id: string;
  householdId: string;
  userId: string | null;
  name: string;
  kind: MemberKind;
  colour: string;
  /** Shown in their circle in place of the initial. */
  emoji?: string | null;
  birthday: string | null;
  briefTime: string; // HH:MM
  briefEnabled: boolean;
  /** HH:MM for an evening look at tomorrow, or null when off. */
  eveningBriefTime: string | null;
  /** Off silences every activity reminder. */
  remindersEnabled: boolean;
  /** Usual minutes before an activity to remind this person. */
  reminderMinutes: number;
  /** The starting point last chosen for this member. `permissions` is what counts. */
  access: MemberAccess;
  /** What this member can see and do, area by area; set by the primary account holder. */
  permissions: Permissions;
}

/** An invite made out to the signed-in person's email address. */
export interface EmailInvite {
  id: string;
  householdName: string;
  invitedBy: string | null;
  kind: 'adult' | 'teen';
  access: MemberAccess;
  expiresAt: string;
}

export interface InviteOptions {
  access?: MemberAccess;
  /** Lets the person join with one tap when they sign in with this address. */
  email?: string | null;
}

export type DependentKind = Exclude<MemberKind, 'adult'>;

export interface NewDependent {
  name: string;
  kind: DependentKind;
  colour: string;
  emoji?: string | null;
  birthday: string | null;
}

export type MemberPatch = Partial<Pick<Member, 'name' | 'kind' | 'colour' | 'emoji' | 'birthday' | 'briefTime' | 'briefEnabled' | 'eveningBriefTime' | 'remindersEnabled' | 'reminderMinutes'>>;

export interface NewHousehold {
  name: string;
  displayName: string;
  timeZone: string;
  /** A code from COUNTRIES, or OTHER_COUNTRY. */
  country: string;
  /** Australia only, for public holidays. */
  state: string | null;
}

export interface PromoGrant {
  plan: PlanId;
  startsAt: string;
  endsAt: string;
}

export interface PlanDetails {
  plan: PlanId;
  freeAccessUntil: string | null;
  promo: PromoGrant | null;
}

/** A paid plan the person has now. Written only by the server, when billing is connected. */
export interface Subscription {
  plan: PlanId;
  status: 'trialing' | 'active';
  /** When the trial or paid period ends, if known. */
  endsAt: string | null;
}

/** Enough to show who a plan is for. */
export interface PersonName {
  id: string;
  name: string;
  colour: string;
  emoji?: string | null;
}

export interface MyHousehold {
  household: Household;
  me: Member;
}

/**
 * Everything screens need for households and members. There are two
 * versions: Supabase for real data, and an in-memory one for sample mode
 * and tests.
 */
export interface HouseholdRepo {
  myHousehold(): Promise<MyHousehold | null>;
  createHousehold(input: NewHousehold): Promise<string>;
  joinHousehold(code: string, displayName: string): Promise<string>;
  listMembers(householdId: string): Promise<Member[]>;
  addDependent(householdId: string, input: NewDependent): Promise<Member>;
  updateMember(id: string, patch: MemberPatch): Promise<Member>;
  removeMember(id: string): Promise<void>;
  createInvite(householdId: string, kind: 'adult' | 'teen', memberId?: string, options?: InviteOptions): Promise<string>;
  /** Whether the household's plan has room for another adult, and for another teen. */
  inviteRoom(householdId: string): Promise<{ adults: boolean; teens: boolean }>;
  /** Invites made out to the signed-in person's email address. */
  myInvites(): Promise<EmailInvite[]>;
  /** How someone without a household left their last one: by choice, or removed by someone else. Null if they never had one. */
  howILeft(): Promise<'left' | 'removed' | null>;
  /** Adults only. With no other adult in it, the household is deleted. Their own jobs, pay and health data are kept. */
  leaveHousehold(householdId: string): Promise<void>;
  /** Names for the plans someone sees when they can't see everyone's details. */
  peopleOnMyPlans(householdId: string): Promise<PersonName[]>;
  acceptEmailInvite(inviteId: string, displayName: string): Promise<string>;
  /** Primary account holder only. */
  setMemberPermissions(memberId: string, permissions: Permissions): Promise<void>;
  /** Primary account holder hands the role to another adult. */
  transferPrimary(memberId: string): Promise<void>;

  /** Kinroot calendar events that could fall in [from, to), repeating ones included. */
  listEvents(householdId: string, from: Date, to: Date): Promise<CalendarEvent[]>;
  /** Work times for the timeline, without job names or pay. */
  busyBlocks(householdId: string, from: Date, to: Date): Promise<BusyBlock[]>;
  getEvent(id: string): Promise<CalendarEvent | null>;
  createEvent(householdId: string, input: EventInput): Promise<CalendarEvent>;
  /**
   * `seen` is the updatedAt this change was based on, here and in the saves
   * below. If someone else saved since, nothing is saved and it throws ChangedError.
   */
  updateEvent(id: string, input: EventInput, seen?: string): Promise<CalendarEvent>;
  deleteEvent(id: string): Promise<void>;

  /** The plan the signed-in person has right now (Family counts as Pro). */
  myPlan(): Promise<PlanId>;
  planDetails(): Promise<PlanDetails>;
  /** The signed-in person's own running trial or paid plan; null when they pay for nothing. */
  mySubscription(): Promise<Subscription | null>;
  /** Null when the code doesn't work (unknown, used or expired). */
  redeemPromoCode(code: string): Promise<PromoGrant | null>;
  /** What deleting the signed-in person's account would do to each household. */
  accountDeletionPreview(): Promise<DeletionPreview[]>;
  /** Deletes the signed-in person's account and data for good, then signs them out. */
  deleteMyAccount(): Promise<void>;
  /** Jobs and work belong to one adult and are private to them. */
  listJobs(memberId: string, options?: { includeArchived?: boolean }): Promise<Job[]>;
  createJob(householdId: string, memberId: string, input: JobInput): Promise<Job>;
  updateJob(id: string, input: JobInput): Promise<Job>;
  archiveJob(id: string): Promise<void>;
  listWorkEntries(memberId: string, from: Date, to: Date): Promise<WorkEntry[]>;
  createWorkEntries(householdId: string, memberId: string, inputs: WorkEntryInput[]): Promise<WorkEntry[]>;
  updateWorkEntry(id: string, input: WorkEntryInput): Promise<WorkEntry>;
  /** For a regular shift, only that day's goes, and it doesn't come back. */
  deleteWorkEntry(id: string): Promise<void>;
  /** Puts back a shift the person was off for. */
  workAnyway(id: string): Promise<void>;
  /** Shifts that are the same every week. Their work entries are made for about a year ahead. */
  listRegularShifts(memberId: string): Promise<RegularShift[]>;
  /** Changes count from today. Past shifts, and coming ones changed by hand, stay as they are. */
  saveRegularShift(householdId: string, memberId: string, id: string | null, input: RegularShiftInput): Promise<void>;
  /** Takes the coming shifts away and keeps the past ones. */
  deleteRegularShift(id: string): Promise<void>;
  /** Makes shifts for the days that have come into range since last time. Gives how many. */
  topUpShifts(): Promise<number>;
  /** The person's own days off and holidays, from a day on. Planned shifts on them are off. */
  listTimeOff(memberId: string, from: Date): Promise<TimeOff[]>;
  saveTimeOff(householdId: string, memberId: string, id: string | null, input: TimeOffInput): Promise<void>;
  /** Their shifts come back. */
  deleteTimeOff(id: string): Promise<void>;
  /** Who in the household is off in [from, to), for people who may see it. */
  householdTimeOff(householdId: string, from: Date, to: Date): Promise<FamilyTimeOff[]>;
  listRateRules(jobIds: string[]): Promise<Map<string, RateRule[]>>;
  /** Replaces all of a job's extra rates. */
  saveRateRules(jobId: string, rules: RateRule[]): Promise<void>;
  /** Public holiday dates (YYYY-MM-DD) for the country and state, national ones included. */
  listPublicHolidays(country: string, state: string | null, from: Date, to: Date): Promise<string[]>;

  /** Kids' and other dependents' activities, each with the person who helps. */
  listActivities(householdId: string): Promise<Activity[]>;
  saveActivity(householdId: string, id: string | null, input: ActivityInput, seen?: string): Promise<Activity>;
  deleteActivity(id: string): Promise<void>;
  /** What this person chose for their own reminders. Private to them. */
  listReminders(memberId: string): Promise<ActivityReminder[]>;
  setReminder(householdId: string, memberId: string, target: ReminderTarget, setting: ReminderSetting): Promise<void>;
  listRoutines(householdId: string): Promise<Routine[]>;
  /** Creates or changes a routine. Steps with an id keep their ticks. */
  saveRoutine(householdId: string, id: string | null, input: RoutineInput, seen?: string): Promise<Routine>;
  deleteRoutine(id: string): Promise<void>;
  listRoutineChecks(householdId: string, onDate: string): Promise<RoutineCheck[]>;
  setRoutineCheck(householdId: string, itemId: string, onDate: string, done: boolean, doneBy: string | null): Promise<void>;
  /** Steps ticked inside events and activities that start in [from, to). */
  listPlanChecks(householdId: string, from: Date, to: Date): Promise<PlanCheck[]>;
  setPlanCheck(householdId: string, target: PlanTarget, onDate: string, step: string, done: boolean): Promise<void>;

  /** Open tasks the person can see, and ones finished in the last week. */
  listTasks(householdId: string): Promise<FamilyTask[]>;
  /** Creates or changes a task. Newly assigned people are notified by the server. */
  saveTask(householdId: string, id: string | null, input: TaskInput, seen?: string): Promise<FamilyTask>;
  setTaskDone(id: string, done: boolean): Promise<void>;
  deleteTask(id: string): Promise<void>;
  /** The person's unread notifications, newest first. */
  listNotices(memberId: string): Promise<Notice[]>;
  markNoticesRead(ids: string[]): Promise<void>;

  /** My Health, private to the person. Null until they turn it on. */
  getHealthSettings(memberId: string): Promise<HealthSettings | null>;
  saveHealthSettings(householdId: string, memberId: string, settings: HealthSettings): Promise<void>;
  /** Turns My Health off and deletes everything saved in it. */
  deleteHealthData(memberId: string): Promise<void>;
  listWorkouts(memberId: string, from: Date, to: Date): Promise<Workout[]>;
  getWorkout(id: string): Promise<Workout | null>;
  saveWorkout(householdId: string, memberId: string, id: string | null, input: WorkoutInput): Promise<Workout>;
  deleteWorkout(id: string): Promise<void>;
  getHealthDay(memberId: string, onDate: string): Promise<HealthDay>;
  setEnergy(householdId: string, memberId: string, onDate: string, energy: EnergyLevel | null): Promise<void>;
  setHabit(householdId: string, memberId: string, onDate: string, habit: Habit, done: boolean): Promise<void>;
  /** The household's challenges ending on or after a day, with everyone's minutes. */
  listChallenges(householdId: string, endingFrom: string): Promise<Challenge[]>;
  /** Starts one (part of Pro) when id is null, otherwise changes it. */
  saveChallenge(householdId: string, createdBy: string, id: string | null, input: ChallengeInput): Promise<void>;
  deleteChallenge(id: string): Promise<void>;
  addChallengeMinutes(input: { householdId: string; challengeId: string; memberId: string; addedBy: string; onDate: string; minutes: number }): Promise<void>;
  deleteChallengeMinutes(id: string): Promise<void>;
  /** Replaces the person's own minutes from their phone for a day. 0 takes them back. */
  setAutoMinutes(challengeId: string, memberId: string, onDate: string, minutes: number): Promise<void>;
  /** Replaces the times when the server holds back pushes. */
  saveQuietWindows(memberId: string, windows: Interval[]): Promise<void>;

  listShoppingLists(householdId: string): Promise<ShoppingList[]>;
  /** Null goes back to the ones the app starts with. */
  setQuickPicks(listId: string, picks: string[] | null): Promise<void>;
  listShoppingItems(listId: string): Promise<ShoppingItem[]>;
  addShoppingItem(
    householdId: string,
    listId: string,
    input: { name: string; quantity: string | null; aisle: string | null },
    addedBy: string | null,
  ): Promise<ShoppingItem>;
  setShoppingItemChecked(id: string, checked: boolean, by: string | null): Promise<void>;
  setShoppingItemQuantity(id: string, quantity: string): Promise<void>;
  deleteShoppingItem(id: string): Promise<void>;
  /** What the household has bought before, most often first. */
  listUsualItems(householdId: string): Promise<UsualItem[]>;
  /** Removes every ticked item from a list. */
  clearCheckedItems(listId: string): Promise<void>;
}

/** A problem worth showing to the person, in plain words. */
export class FriendlyError extends Error {}

/** Not saved, because someone else changed it since `seen`. Holds what is saved now. */
export class ChangedError<T extends { updatedAt?: string } = { updatedAt?: string }> extends FriendlyError {
  constructor(readonly latest: T) {
    super('Someone else changed this while you had it open. Open it again to see their change.');
  }
}
