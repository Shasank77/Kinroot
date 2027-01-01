import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useRef } from 'react';

import { useAuth } from '@/lib/auth';
import { tickFeel } from '@/lib/haptics';
import { FROM_FORM } from '@/lib/offlineSaves';

import { useRepo } from './RepoProvider';
import { toDateText, type EventInput } from '@/domain/eventInput';
import { can, type Permissions } from '@/domain/access';
import { changedMessage } from '@/domain/editing';
import type { ActivityInput, Routine, RoutineInput } from '@/domain/family';
import { isCheckFor, ticksOf, type PlanCheck, type PlanTarget, type PlanTick } from '@/domain/planSteps';
import { addDays, startOfDay } from '@/domain/recurrence';
import { workoutsToItems } from '@/domain/health';
import type { RegularShiftInput } from '@/domain/regularShifts';
import type { ReminderSetting, ReminderTarget } from '@/domain/reminders';
import type { ShoppingItem, ShoppingList } from '@/domain/shopping';
import { phoneEventsToItems, type PhoneCalendarSettings } from '@/domain/phoneCalendar';
import { countOverdue, type FamilyTask, type TaskInput } from '@/domain/tasks';
import { timeOffToItems, type TimeOffInput } from '@/domain/timeOff';
import { buildTimeline, sortTimeline } from '@/domain/timeline';
import { listPhoneCalendars, listPhoneEvents, loadPhoneSettings, phoneCalendarsSupported, savePhoneSettings } from '@/lib/phoneCalendar';
import { upcoming } from '@/domain/upcoming';
import { estimateEntries, type RateRule } from '@/domain/pay';
import { DEFAULT_MONEY_SETTINGS, resolveMoney, type MoneySettings } from '@/domain/moneySettings';
import type { Job, JobInput, WorkEntry, WorkEntryInput } from '@/domain/work';
import { loadMoneySettings, saveMoneySettings } from '@/lib/moneySettings';
import { useNow, useToday } from '@/lib/useNow';

import { ChangedError, FriendlyError, type HouseholdRepo, type InviteOptions, type Member, type MemberPatch, type NewDependent, type NewHousehold, type PersonName } from './types';

export const keys = {
  myHousehold: (userId: string | undefined) => ['my-household', userId] as const,
  members: (householdId: string | undefined) => ['members', householdId] as const,
  events: (householdId: string | undefined, from: number, to: number) => ['events', householdId, from, to] as const,
  busy: (householdId: string | undefined, from: number, to: number) => ['busy', householdId, from, to] as const,
};

/** The signed-in person's household and their own member row, or null if they have none yet. */
export function useMyHousehold() {
  const repo = useRepo();
  const { session, sampleMode, ready } = useAuth();
  const userId = sampleMode ? 'sample-user' : session?.user.id;
  return useQuery({
    queryKey: keys.myHousehold(userId),
    queryFn: () => repo.myHousehold(),
    enabled: ready && !!userId,
  });
}

export function useMembers() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: keys.members(household?.id),
    queryFn: () => repo.listMembers(household!.id),
    enabled: !!household,
  });
}

/**
 * Names and colours for plans: everyone in the household or, for someone who
 * can't see everyone's details, those on the plans they can see.
 */
export function usePeople(): PersonName[] | undefined {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const members = useMembers().data;
  const others = useQuery({
    queryKey: ['people', mine?.household.id],
    queryFn: () => repo.peopleOnMyPlans(mine!.household.id),
    enabled: !!mine && !can(mine.me, 'people', 'view'),
  }).data;
  return useMemo(
    () => members && [...members, ...(others ?? []).filter((p) => !members.some((m) => m.id === p.id))],
    [members, others],
  );
}

function useInvalidateHousehold() {
  const client = useQueryClient();
  return () => Promise.all([
    client.invalidateQueries({ queryKey: ['my-household'] }),
    client.invalidateQueries({ queryKey: ['members'] }),
  ]);
}

export function useCreateHousehold() {
  const repo = useRepo();
  const invalidate = useInvalidateHousehold();
  return useMutation({
    mutationFn: (input: NewHousehold) => repo.createHousehold(input),
    onSuccess: invalidate,
  });
}

export function useJoinHousehold() {
  const repo = useRepo();
  const invalidate = useInvalidateHousehold();
  return useMutation({
    mutationFn: ({ code, displayName }: { code: string; displayName: string }) =>
      repo.joinHousehold(code, displayName),
    onSuccess: invalidate,
  });
}

export function useAddDependent() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const invalidate = useInvalidateHousehold();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: (input: NewDependent) => repo.addDependent(household!.id, input),
    onSuccess: invalidate,
  });
}

export function useUpdateMember() {
  const repo = useRepo();
  const invalidate = useInvalidateHousehold();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: ({ id, patch }: { id: string; patch: MemberPatch }) => repo.updateMember(id, patch),
    onSuccess: invalidate,
  });
}

export function useRemoveMember() {
  const repo = useRepo();
  const client = useQueryClient();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: (id: string) => repo.removeMember(id),
    // Their name comes off everything they were on.
    onSuccess: () =>
      Promise.all(
        ['my-household', 'members', 'tasks', 'events', 'event', 'activities', 'routines', 'busy'].map((key) =>
          client.invalidateQueries({ queryKey: [key] }),
        ),
      ),
  });
}

export function useCreateInvite() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useMutation({
    mutationFn: ({ kind, memberId, ...options }: { kind: 'adult' | 'teen'; memberId?: string } & InviteOptions) =>
      repo.createInvite(household!.id, kind, memberId, options),
  });
}

/** Whether this household's plan has room to invite another adult or teen. */
export function useInviteRoom() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: ['invites', 'room', household?.id],
    queryFn: () => repo.inviteRoom(household!.id),
    enabled: !!household,
  });
}

/** How the signed-in person left their last household, so the set-up page can say why it opened. */
export function useHowILeft() {
  const repo = useRepo();
  const { session } = useAuth();
  return useQuery({ queryKey: ['how-i-left', session?.user.id], queryFn: () => repo.howILeft(), enabled: !!session });
}

export function useLeaveHousehold() {
  const repo = useRepo();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (householdId: string) => repo.leaveHousehold(householdId),
    // Without a household the set-up page opens, and everything saved from this one is forgotten.
    onSuccess: () =>
      Promise.all(['my-household', 'how-i-left', 'invites', 'account'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
}

/** Invites made out to the signed-in person's email address. */
export function useMyInvites() {
  const repo = useRepo();
  const { session, sampleMode } = useAuth();
  return useQuery({
    queryKey: ['invites', 'mine', session?.user.id],
    queryFn: () => repo.myInvites(),
    enabled: !sampleMode && !!session,
  });
}

export function useAcceptEmailInvite() {
  const repo = useRepo();
  const invalidate = useInvalidateHousehold();
  return useMutation({
    mutationFn: ({ inviteId, displayName }: { inviteId: string; displayName: string }) =>
      repo.acceptEmailInvite(inviteId, displayName),
    onSuccess: invalidate,
  });
}

/** Sets what a member can see and do, showing the choice straight away. */
export function useSetMemberPermissions() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const client = useQueryClient();
  const invalidate = useInvalidateHousehold();
  const key = keys.members(household?.id);
  return useMutation({
    mutationFn: ({ memberId, permissions }: { memberId: string; permissions: Permissions }) =>
      repo.setMemberPermissions(memberId, permissions),
    // One at a time, so quick taps save in the order they were made.
    scope: { id: 'member-permissions' },
    onMutate: async ({ memberId, permissions }) => {
      await client.cancelQueries({ queryKey: key });
      client.setQueryData<Member[]>(key, (members) => members?.map((m) => (m.id === memberId ? { ...m, permissions } : m)));
    },
    // After a failure too, so the screen goes back to what is saved.
    onSettled: invalidate,
  });
}

export function useTransferPrimary() {
  const repo = useRepo();
  const invalidate = useInvalidateHousehold();
  return useMutation({ mutationFn: (memberId: string) => repo.transferPrimary(memberId), onSuccess: invalidate });
}

/** The message to show for a failed action. */
export function errorText(error: unknown): string | undefined {
  if (!error) return undefined;
  return error instanceof Error ? error.message : 'Something went wrong. Try again.';
}

/** What the server sends for the timeline of [from, to). */
function timelineQueries(repo: HouseholdRepo, householdId: string | undefined, from: Date, to: Date) {
  return {
    events: { queryKey: keys.events(householdId, from.getTime(), to.getTime()), queryFn: () => repo.listEvents(householdId!, from, to) },
    busy: { queryKey: keys.busy(householdId, from.getTime(), to.getTime()), queryFn: () => repo.busyBlocks(householdId!, from, to) },
    off: { queryKey: ['time-off', 'household', householdId, from.getTime(), to.getTime()], queryFn: () => repo.householdTimeOff(householdId!, from, to) },
  };
}

/** When people in the household work, as far as this person may see. */
export function useBusyBlocks(from: Date, to: Date) {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({ ...timelineQueries(repo, household?.id, from, to).busy, enabled: !!household });
}

/** Loads the days or weeks before and after [from, to) once it's on screen, so moving to them shows them at once. */
export function useTimelineAhead(from: Date, days: number, ready: boolean) {
  const repo = useRepo();
  const client = useQueryClient();
  const householdId = useMyHousehold().data?.household.id;
  const start = from.getTime();
  useEffect(() => {
    if (!ready || !householdId) return;
    for (const first of [addDays(new Date(start), days), addDays(new Date(start), -days)]) {
      const { events, busy, off } = timelineQueries(repo, householdId, first, addDays(first, days));
      client.prefetchQuery(events);
      client.prefetchQuery(busy);
      client.prefetchQuery(off);
    }
  }, [client, repo, householdId, start, days, ready]);
}

/** The household timeline for [from, to): events, work times and birthdays. */
export function useTimeline(from: Date, to: Date) {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const members = useMembers();
  const rangeQueries = timelineQueries(repo, household?.id, from, to);
  const events = useQuery({ ...rangeQueries.events, enabled: !!household });
  const busy = useQuery({ ...rangeQueries.busy, enabled: !!household });
  // Everything else still shows if it can't be loaded.
  const off = useQuery({ ...rangeQueries.off, enabled: !!household });
  const activities = useActivities();
  const people = usePeople();
  const me = useMyHousehold().data?.me;
  const phone = usePhoneEvents(from, to);
  // The person's own workouts. The timeline still shows if they can't be loaded.
  const workouts = useQuery({
    queryKey: ['health', 'workouts', me?.id, from.getTime(), to.getTime()],
    queryFn: () => repo.listWorkouts(me!.id, from, to),
    enabled: me?.kind === 'adult',
  }).data;
  const items =
    events.data && busy.data && members.data && people && activities.data
      ? sortTimeline([
          ...buildTimeline(from, to, {
            events: events.data,
            busy: busy.data,
            activities: activities.data,
            members: people.map((p) => ({ ...p, birthday: members.data.find((m) => m.id === p.id)?.birthday ?? null })),
          }),
          ...timeOffToItems(off.data ?? [], people, from, to),
          // Events from this phone's own calendars, for the person signed in on it.
          ...(me && phone.events && phone.calendars
            ? phoneEventsToItems(phone.events, phone.calendars, me.id, me.colour)
            : []),
          ...(me && workouts ? workoutsToItems(workouts, me.colour) : []),
        ])
      : undefined;
  return {
    items,
    events: events.data,
    isLoading: events.isLoading || busy.isLoading || members.isLoading || activities.isLoading,
    error: events.error ?? busy.error ?? members.error ?? activities.error,
    refetch: () => Promise.all([events.refetch(), busy.refetch(), off.refetch()]),
  };
}

function useInvalidateEvents() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ['events'] }),
      client.invalidateQueries({ queryKey: ['event'] }),
    ]);
}

interface Versioned {
  id: string;
  updatedAt?: string;
}

/** What an edit was based on, to notice when someone else saved in the meantime. */
export interface EditFrom<T> {
  version?: string;
  /** What is different now from what the form was filled in with, in words. */
  changes(latest: T): string[];
}

/** Not saved, because someone else changed the same parts while the form was open. */
export class EditConflict extends FriendlyError {
  constructor(changed: string[]) {
    super(changedMessage(changed));
  }
}

/** Saves unless someone else changed what the form shows. A change that doesn't show in it, such as a tick, is no reason to stop. */
async function saveUnlessChanged<T extends Versioned>(save: (seen?: string) => Promise<T>, from: EditFrom<T> | undefined): Promise<T> {
  let seen = from?.version;
  for (;;) {
    try {
      return await save(seen);
    } catch (error) {
      if (!from || !(error instanceof ChangedError)) throw error;
      const latest = error.latest as T;
      const changed = from.changes(latest);
      if (changed.length > 0 || !latest.updatedAt) throw new EditConflict(changed);
      seen = latest.updatedAt;
    }
  }
}

/**
 * Saves an event, activity or task, then the person's own reminder if they
 * chose one, and the ticks of a plan that is brought back. If only the reminder fails, saving again doesn't add a second
 * copy, or mistake the first save for someone else's.
 */
function useSaveWithReminder<Input, T extends Versioned>(
  save: (id: string | null, input: Input, seen?: string) => Promise<T>,
  targetOf: (id: string) => ReminderTarget,
) {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const last = useRef<T | null>(null);
  return async ({ id, input, myReminder, ticks, from }: { id?: string; input: Input; myReminder?: ReminderSetting | null; ticks?: PlanTick[]; from?: EditFrom<T> }) => {
    const target = id ?? last.current?.id ?? null;
    const base = from && last.current ? { ...from, version: last.current.updatedAt } : from;
    const saved = await saveUnlessChanged((seen) => save(target, input, seen), base);
    last.current = saved;
    const plan = targetOf(saved.id);
    // The plan is back even if a tick isn't, so that doesn't count as failing.
    if (ticks && !('taskId' in plan)) await Promise.allSettled(ticks.map(({ onDate, step }) => repo.setPlanCheck(mine!.household.id, plan, onDate, step, true)));
    if (myReminder) await repo.setReminder(mine!.household.id, mine!.me.id, plan, myReminder);
  };
}

export function useSaveEvent() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const client = useQueryClient();
  const invalidate = useInvalidateEvents();
  const save = useSaveWithReminder(
    (id: string | null, input: EventInput, seen?: string) => (id ? repo.updateEvent(id, input, seen) : repo.createEvent(household!.id, input)),
    (eventId) => ({ eventId }),
  );
  return useMutation({
    meta: FROM_FORM,
    mutationFn: save,
    // After a failure too, in case only the reminder failed.
    onSettled: () => Promise.all([invalidate(), ...['reminders', 'plan-checks'].map((key) => client.invalidateQueries({ queryKey: [key] }))]),
  });
}

export function useDeleteEvent() {
  const repo = useRepo();
  const invalidate = useInvalidateEvents();
  return useMutation({ meta: FROM_FORM, mutationFn: (id: string) => repo.deleteEvent(id), onSuccess: invalidate });
}

/** One event by id, for the edit screen. */
export function useEvent(id: string | undefined) {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: ['event', household?.id, id],
    queryFn: () => repo.getEvent(id!),
    enabled: !!household && !!id,
  });
}

export function useMyPlan() {
  const repo = useRepo();
  const { session, sampleMode } = useAuth();
  return useQuery({
    queryKey: ['plan', sampleMode ? 'sample' : session?.user.id],
    queryFn: () => repo.myPlan(),
    enabled: sampleMode || !!session,
  });
}

/** The signed-in adult's own jobs and clients. */
export function useJobs() {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({
    queryKey: ['jobs', me?.id],
    queryFn: () => repo.listJobs(me!.id),
    enabled: !!me && me.kind === 'adult',
  });
}

/** Archived jobs too, because work already done there keeps its name and pay. */
export function useAllJobs() {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({
    queryKey: ['jobs', me?.id, 'with-archived'],
    queryFn: () => repo.listJobs(me!.id, { includeArchived: true }),
    enabled: !!me && me.kind === 'adult',
  });
}

function workQuery(repo: HouseholdRepo, memberId: string | undefined, from: Date, to: Date) {
  return { queryKey: ['work', memberId, from.getTime(), to.getTime()], queryFn: () => repo.listWorkEntries(memberId!, from, to) };
}

export function useWorkEntries(from: Date, to: Date) {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({ ...workQuery(repo, me?.id, from, to), enabled: !!me && me.kind === 'adult' });
}

/**
 * Loads these times too once the page's own work has, so the page that shows
 * them opens at once. `loadedAt` is when that was, 0 until then: each time it
 * loads again these do too, or a week next door would open with old figures.
 */
export function useWorkAhead(ranges: { from: Date; to: Date }[], loadedAt: number) {
  const repo = useRepo();
  const client = useQueryClient();
  const me = useMyHousehold().data?.me;
  const memberId = me?.kind === 'adult' ? me.id : undefined;
  const wanted = ranges.map(({ from, to }) => `${from.getTime()}-${to.getTime()}`).join(',');
  useEffect(() => {
    if (!loadedAt || !memberId) return;
    for (const range of wanted.split(',')) {
      const [from, to] = range.split('-').map((time) => new Date(Number(time)));
      client.prefetchQuery(workQuery(repo, memberId, from, to));
    }
  }, [client, repo, memberId, wanted, loadedAt]);
}

function useInvalidateWork() {
  const client = useQueryClient();
  return () => {
    // Weeks that aren't on screen would open with their old hours and pay before the new ones arrive.
    client.removeQueries({ queryKey: ['work'], type: 'inactive' });
    return Promise.all(['jobs', 'work', 'busy', 'regular-shifts', 'time-off'].map((key) => client.invalidateQueries({ queryKey: [key] })));
  };
}

export function useSaveJob() {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const invalidate = useInvalidateWork();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: async ({ id, input, rules }: { id?: string; input: JobInput; rules?: RateRule[] }) => {
      const job = id ? await repo.updateJob(id, input) : await repo.createJob(mine!.household.id, mine!.me.id, input);
      if (rules) await repo.saveRateRules(job.id, input.payType === 'hourly' ? rules : []);
      return job;
    },
    onSuccess: invalidate,
  });
}

export function useRateRules(jobIds: string[]) {
  const repo = useRepo();
  return useQuery({
    queryKey: ['jobs', 'rates', [...jobIds].sort().join(',')],
    queryFn: () => repo.listRateRules(jobIds),
    enabled: jobIds.length > 0,
  });
}

export function usePublicHolidays(from: Date, to: Date) {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: ['holidays', household?.country, household?.state, from.getFullYear(), to.getFullYear()],
    queryFn: async () =>
      new Set(
        await repo.listPublicHolidays(
          household!.country,
          household!.state,
          new Date(from.getFullYear(), 0, 1),
          new Date(to.getFullYear() + 1, 0, 1),
        ),
      ),
    enabled: !!household,
    staleTime: 24 * 3_600_000,
  });
}

/** Estimated pay for each entry, once jobs, rates and holidays are loaded. */
export function useIncome(entries: WorkEntry[] | undefined, from: Date, to: Date) {
  return usePayFor(useAllJobs().data, entries, from, to);
}

function usePayFor(jobs: Job[] | undefined, entries: WorkEntry[] | undefined, from: Date, to: Date) {
  const rates = useRateRules((jobs ?? []).map((j) => j.id));
  const holidays = usePublicHolidays(from, to);
  const rules = rates.data;
  const dates = holidays.data;
  // Pay is worked out minute by minute, so only redo it when something changed.
  const pays = useMemo(() => {
    if (!entries || !jobs || !dates || (jobs.length > 0 && !rules)) return undefined;
    return estimateEntries(entries, jobs, rules ?? new Map(), dates);
  }, [entries, jobs, rules, dates]);
  return { pays, error: rates.error ?? holidays.error };
}

export function useSaveMoneySettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<MoneySettings>) => saveMoneySettings({ ...(await loadMoneySettings()), ...patch }),
    networkMode: 'always',
    onSuccess: () => client.invalidateQueries({ queryKey: ['money'] }),
  });
}

/** The person's location, currency and tax details. `settings` is undefined until loaded. */
export function useMoney() {
  const settings = useQuery({ queryKey: ['money', 'settings'], queryFn: loadMoneySettings, networkMode: 'always' }).data;
  const household = useMyHousehold().data?.household;
  return { ...resolveMoney(settings ?? DEFAULT_MONEY_SETTINGS, household?.country), settings };
}

/** Pay for [from, to), archived jobs included, so money already earned still counts. */
export function useTaxYearPay(from: Date, to: Date) {
  const jobs = useAllJobs();
  const work = useWorkEntries(from, to);
  const { pays, error } = usePayFor(jobs.data, work.data, from, to);
  return {
    data: jobs.data && work.data && pays ? { jobs: jobs.data, entries: work.data, pays } : undefined,
    error: jobs.error ?? work.error ?? error,
  };
}

export function useArchiveJob() {
  const repo = useRepo();
  const invalidate = useInvalidateWork();
  return useMutation({ meta: FROM_FORM, mutationFn: (id: string) => repo.archiveJob(id), onSuccess: invalidate });
}

export function useAddWork() {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const invalidate = useInvalidateWork();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: (inputs: WorkEntryInput[]) => repo.createWorkEntries(mine!.household.id, mine!.me.id, inputs),
    onSuccess: invalidate,
  });
}

export function useUpdateWork() {
  const repo = useRepo();
  const invalidate = useInvalidateWork();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: ({ id, input }: { id: string; input: WorkEntryInput }) => repo.updateWorkEntry(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteWork() {
  const repo = useRepo();
  const invalidate = useInvalidateWork();
  return useMutation({ meta: FROM_FORM, mutationFn: (id: string) => repo.deleteWorkEntry(id), onSuccess: invalidate });
}

export function useWorkAnyway() {
  const repo = useRepo();
  const invalidate = useInvalidateWork();
  return useMutation({ meta: FROM_FORM, mutationFn: (id: string) => repo.workAnyway(id), onSuccess: invalidate });
}

export function useRegularShifts() {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({
    queryKey: ['regular-shifts', me?.id],
    queryFn: () => repo.listRegularShifts(me!.id),
    enabled: me?.kind === 'adult',
  });
}

export function useSaveRegularShift() {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const invalidate = useInvalidateWork();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: ({ id, input }: { id?: string; input: RegularShiftInput }) =>
      repo.saveRegularShift(mine!.household.id, mine!.me.id, id ?? null, input),
    onSuccess: invalidate,
  });
}

export function useDeleteRegularShift() {
  const repo = useRepo();
  const invalidate = useInvalidateWork();
  return useMutation({ meta: FROM_FORM, mutationFn: (id: string) => repo.deleteRegularShift(id), onSuccess: invalidate });
}

/** Keeps the household's regular shifts about a year ahead, once a day. Mounted once, in the tabs layout. */
export function useTopUpShifts(): void {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const invalidate = useInvalidateWork();
  const today = useToday();
  useQuery({
    queryKey: ['top-up-shifts', household?.id, toDateText(today)],
    queryFn: async () => {
      const added = await repo.topUpShifts();
      if (added > 0) await invalidate();
      return added;
    },
    enabled: !!household,
    staleTime: Infinity,
  });
}

/** The person's own time off from a day on. */
export function useTimeOff(from: Date) {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({
    queryKey: ['time-off', 'mine', me?.id, from.getTime()],
    queryFn: () => repo.listTimeOff(me!.id, from),
    enabled: me?.kind === 'adult',
  });
}

export function useSaveTimeOff() {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const invalidate = useInvalidateWork();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: ({ id, input }: { id?: string; input: TimeOffInput }) => repo.saveTimeOff(mine!.household.id, mine!.me.id, id ?? null, input),
    onSuccess: invalidate,
  });
}

export function useDeleteTimeOff() {
  const repo = useRepo();
  const invalidate = useInvalidateWork();
  return useMutation({ meta: FROM_FORM, mutationFn: (id: string) => repo.deleteTimeOff(id), onSuccess: invalidate });
}

export function useActivities() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: ['activities', household?.id],
    queryFn: () => repo.listActivities(household!.id),
    enabled: !!household,
  });
}

export function useSaveActivity() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const client = useQueryClient();
  const save = useSaveWithReminder(
    (id: string | null, input: ActivityInput, seen?: string) => repo.saveActivity(household!.id, id, input, seen),
    (activityId) => ({ activityId }),
  );
  return useMutation({
    meta: FROM_FORM,
    mutationFn: save,
    onSettled: () =>
      Promise.all(['activities', 'reminders', 'plan-checks'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useDeleteActivity() {
  const repo = useRepo();
  const client = useQueryClient();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: (id: string) => repo.deleteActivity(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['activities'] }),
  });
}

export function useRoutines() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: ['routines', household?.id],
    queryFn: () => repo.listRoutines(household!.id),
    enabled: !!household,
  });
}

export function useSaveRoutine() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const client = useQueryClient();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: ({ id, input, from }: { id?: string; input: RoutineInput; from?: EditFrom<Routine> }) =>
      saveUnlessChanged((seen) => repo.saveRoutine(household!.id, id ?? null, input, seen), from),
    // After a failure too, so someone else's change shows.
    onSettled: () => client.invalidateQueries({ queryKey: ['routines'] }),
  });
}

export function useDeleteRoutine() {
  const repo = useRepo();
  const client = useQueryClient();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: (id: string) => repo.deleteRoutine(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['routines'] }),
  });
}

export function useRoutineChecks(day: Date) {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const date = toDateText(day);
  return useQuery({
    queryKey: ['checks', household?.id, date],
    queryFn: () => repo.listRoutineChecks(household!.id, date),
    enabled: !!household,
  });
}

/** Ticks or unticks a routine step, showing the change straight away. */
export function useToggleCheck(day: Date) {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const client = useQueryClient();
  const date = toDateText(day);
  const key = ['checks', mine?.household.id, date];
  return useMutation({
    mutationFn: ({ itemId, done }: { itemId: string; done: boolean }) =>
      repo.setRoutineCheck(mine!.household.id, itemId, date, done, mine!.me.id),
    onMutate: async ({ itemId, done }) => {
      if (done) tickFeel();
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<{ routineItemId: string; onDate: string; doneBy: string | null }[]>(key) ?? [];
      const without = before.filter((c) => c.routineItemId !== itemId);
      client.setQueryData(key, done ? [...without, { routineItemId: itemId, onDate: date, doneBy: mine?.me.id ?? null }] : without);
      return { before };
    },
    onError: (_error, _vars, context) => client.setQueryData(key, context?.before),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

/** Steps ticked inside events and activities that start in [from, to). */
export function usePlanChecks(from: Date, to: Date) {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: ['plan-checks', household?.id, toDateText(from), toDateText(to)],
    queryFn: () => repo.listPlanChecks(household!.id, from, to),
    enabled: !!household,
  });
}

/** Reads one plan's ticks from what has been loaded, to keep them before it is deleted. */
export function useLoadedTicks(): (target: PlanTarget, steps: string[] | undefined) => PlanTick[] {
  const client = useQueryClient();
  const householdId = useMyHousehold().data?.household.id;
  return (target, steps) =>
    ticksOf(
      target,
      steps ?? [],
      client.getQueriesData<PlanCheck[]>({ queryKey: ['plan-checks', householdId] }).map(([, checks]) => checks),
    );
}

/** Ticks or unticks a step inside a plan, showing the change straight away. */
export function useTogglePlanStep() {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const client = useQueryClient();
  const all = { queryKey: ['plan-checks', mine?.household.id] };
  return useMutation({
    mutationFn: ({ target, onDate, step, done }: { target: PlanTarget; onDate: string; step: string; done: boolean }) =>
      repo.setPlanCheck(mine!.household.id, target, onDate, step, done),
    onMutate: async ({ target, onDate, step, done }) => {
      if (done) tickFeel();
      await client.cancelQueries(all);
      const before = client.getQueriesData<PlanCheck[]>(all);
      for (const [key, checks] of before) {
        const [from, to] = [String(key[2]), String(key[3])];
        if (!checks || onDate < from || onDate >= to) continue;
        const without = checks.filter((c) => !(isCheckFor(c, target, onDate) && c.step === step));
        client.setQueryData(key, done ? [...without, { eventId: null, activityId: null, ...target, onDate, step, doneBy: mine?.me.id ?? null }] : without);
      }
      return { before };
    },
    onError: (_error, _vars, context) => context?.before.forEach(([key, checks]) => client.setQueryData(key, checks)),
    onSettled: () => client.invalidateQueries(all),
  });
}

export function useTasks() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: ['tasks', household?.id],
    queryFn: () => repo.listTasks(household!.id),
    enabled: !!household,
  });
}

export function useSaveTask() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const client = useQueryClient();
  const save = useSaveWithReminder(
    (id: string | null, input: TaskInput, seen?: string) => repo.saveTask(household!.id, id, input, seen),
    (taskId) => ({ taskId }),
  );
  return useMutation({
    meta: FROM_FORM,
    mutationFn: save,
    onSettled: () => Promise.all(['tasks', 'reminders'].map((key) => client.invalidateQueries({ queryKey: [key] }))),
  });
}

export function useDeleteTask() {
  const repo = useRepo();
  const client = useQueryClient();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: (id: string) => repo.deleteTask(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['tasks'] }),
  });
}

/** How many late tasks this person can see, for the Family tab. */
export function useLateTasks(): number {
  const tasks = useTasks().data;
  const now = useNow();
  return tasks ? countOverdue(tasks, now) : 0;
}

/** Finishes or reopens a task, showing the change straight away. */
export function useToggleTask() {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const client = useQueryClient();
  const key = ['tasks', mine?.household.id];
  return useMutation({
    mutationFn: ({ id, done }: { id: string; done: boolean }) => repo.setTaskDone(id, done),
    onMutate: async ({ id, done }) => {
      if (done) tickFeel();
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<FamilyTask[]>(key);
      client.setQueryData<FamilyTask[]>(key, (tasks) =>
        tasks?.map((t) =>
          t.id === id ? { ...t, doneAt: done ? new Date().toISOString() : null, doneBy: done ? (mine?.me.id ?? null) : null } : t,
        ),
      );
      return { before };
    },
    onError: (_error, _vars, context) => client.setQueryData(key, context?.before),
    onSettled: () => client.invalidateQueries({ queryKey: key }),
  });
}

/** The signed-in person's unread notifications. */
export function useNotices() {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({
    queryKey: ['notices', me?.id],
    queryFn: () => repo.listNotices(me!.id),
    enabled: !!me,
  });
}

export function useMarkNoticesRead() {
  const repo = useRepo();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => repo.markNoticesRead(ids),
    onSettled: () => client.invalidateQueries({ queryKey: ['notices'] }),
  });
}

export function useShoppingList() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const lists = useQuery({
    queryKey: ['shopping', 'lists', household?.id],
    queryFn: () => repo.listShoppingLists(household!.id),
    enabled: !!household,
  });
  const list = lists.data?.[0];
  const items = useQuery({
    queryKey: ['shopping', 'items', list?.id],
    queryFn: () => repo.listShoppingItems(list!.id),
    enabled: !!list,
  });
  const waiting = lists.data ? items : lists;
  return { list, data: items.data, error: waiting.error, fetchStatus: waiting.fetchStatus };
}

/** What the household has bought before, to offer again. Nothing shows if it can't be loaded. */
export function useUsualItems() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: ['shopping', 'usuals', household?.id],
    queryFn: () => repo.listUsualItems(household!.id),
    enabled: !!household,
  }).data;
}

export function useShoppingActions(listId: string | undefined) {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const client = useQueryClient();
  const key = ['shopping', 'items', listId];
  const refresh = () => client.invalidateQueries({ queryKey: ['shopping'] });
  const changing = ['shopping', 'change', listId];
  // After several quick taps, load once at the end, so what is still on its way doesn't blink back.
  const refreshAfterLast = () => (client.isMutating({ mutationKey: changing }) === 1 ? refresh() : undefined);
  const add = useMutation({
    mutationKey: changing,
    mutationFn: (inputs: { name: string; quantity: string | null; aisle: string | null }[]) =>
      Promise.all(inputs.map((input) => repo.addShoppingItem(mine!.household.id, listId!, input, mine?.me.id ?? null))),
    // Show the items straight away, also when offline; they save once the phone is back online.
    onMutate: async (inputs) => {
      await client.cancelQueries({ queryKey: key });
      const pending = inputs.map((input, index): ShoppingItem => ({
        id: `pending-${Date.now()}-${index}`,
        listId: listId!,
        ...input,
        addedBy: mine?.me.id ?? null,
        checkedAt: null,
        checkedBy: null,
        createdAt: new Date().toISOString(),
      }));
      client.setQueryData<ShoppingItem[]>(key, (items) => [...(items ?? []), ...pending]);
      return { pending: pending.map((i) => i.id) };
    },
    onError: (_e, _v, context) =>
      client.setQueryData<ShoppingItem[]>(key, (items) => items?.filter((i) => !context?.pending.includes(i.id))),
    onSettled: refreshAfterLast,
  });
  const toggle = useMutation({
    mutationFn: ({ id, checked }: { id: string; checked: boolean }) => repo.setShoppingItemChecked(id, checked, mine?.me.id ?? null),
    onMutate: async ({ id, checked }) => {
      if (checked) tickFeel();
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<ShoppingItem[]>(key);
      client.setQueryData<ShoppingItem[]>(key, (items) =>
        items?.map((i) => (i.id === id ? { ...i, checkedAt: checked ? new Date().toISOString() : null, checkedBy: checked ? mine?.me.id ?? null : null } : i)),
      );
      return { before };
    },
    onError: (_e, _v, context) => client.setQueryData(key, context?.before),
    onSettled: refresh,
  });
  const setQuantity = useMutation({
    mutationKey: changing,
    // One after the other, so the last tap is the number that stays.
    scope: { id: 'shopping-quantity' },
    mutationFn: ({ id, quantity }: { id: string; quantity: string }) => repo.setShoppingItemQuantity(id, quantity),
    onMutate: async ({ id, quantity }) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<ShoppingItem[]>(key);
      client.setQueryData<ShoppingItem[]>(key, (items) => items?.map((i) => (i.id === id ? { ...i, quantity } : i)));
      return { before };
    },
    onError: (_e, _v, context) => client.setQueryData(key, context?.before),
    onSettled: refreshAfterLast,
  });
  const remove = useMutation({
    mutationFn: (id: string) => repo.deleteShoppingItem(id),
    onMutate: async (id) => {
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<ShoppingItem[]>(key);
      client.setQueryData<ShoppingItem[]>(key, (items) => items?.filter((i) => i.id !== id));
      return { before };
    },
    onError: (_e, _v, context) => client.setQueryData(key, context?.before),
    onSettled: refresh,
  });
  const clear = useMutation({ mutationFn: () => repo.clearCheckedItems(listId!), onSuccess: refresh });
  const listsKey = ['shopping', 'lists', mine?.household.id];
  const setQuickPicks = useMutation({
    mutationFn: (picks: string[] | null) => repo.setQuickPicks(listId!, picks),
    // One after the other, so the last change is the one that stays.
    scope: { id: 'quick-picks' },
    onMutate: async (quickPicks) => {
      await client.cancelQueries({ queryKey: listsKey });
      const before = client.getQueryData<ShoppingList[]>(listsKey);
      client.setQueryData<ShoppingList[]>(listsKey, (lists) => lists?.map((l) => (l.id === listId ? { ...l, quickPicks } : l)));
      return { before };
    },
    onError: (_e, _v, context) => client.setQueryData(listsKey, context?.before),
    onSettled: refresh,
  });
  return { add, toggle, setQuantity, remove, clear, setQuickPicks };
}

/** How far back search looks for events, and how far ahead. */
const SEARCH_BACK_DAYS = 365;
const SEARCH_AHEAD_DAYS = 730;

/** Events from the last year and the next two, for search. */
export function useAllEvents() {
  const repo = useRepo();
  const today = useToday();
  const household = useMyHousehold().data?.household;
  return useQuery({
    queryKey: ['events', household?.id, 'search', today.getTime()],
    queryFn: () => repo.listEvents(household!.id, addDays(today, -SEARCH_BACK_DAYS), addDays(today, SEARCH_AHEAD_DAYS)),
    enabled: !!household,
  });
}

/** Birthdays and yearly events in the next 30 days. */
export function useUpcoming() {
  const repo = useRepo();
  const household = useMyHousehold().data?.household;
  const members = useMembers();
  const events = useQuery({
    queryKey: ['events', household?.id, 'yearly'],
    queryFn: () => repo.listEvents(household!.id, startOfDay(new Date()), addDays(startOfDay(new Date()), 31)),
    enabled: !!household,
  });
  const waiting = members.data ? events : members;
  const data =
    members.data && events.data
      ? upcoming(
          members.data.map((m) => ({ id: m.id, name: m.name, colour: m.colour, birthday: m.birthday })),
          events.data,
          new Date(),
        )
      : undefined;
  return { data, error: waiting.error, fetchStatus: waiting.fetchStatus };
}

/** Which phone calendars to show, saved on this phone only. */
export function usePhoneSettings() {
  return useQuery({ queryKey: ['phone', 'settings'], queryFn: loadPhoneSettings, enabled: phoneCalendarsSupported });
}

export function useSavePhoneSettings() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (settings: PhoneCalendarSettings) => savePhoneSettings(settings),
    onSuccess: () => client.invalidateQueries({ queryKey: ['phone'] }),
  });
}

export function usePhoneCalendars(enabled: boolean) {
  return useQuery({ queryKey: ['phone', 'calendars'], queryFn: listPhoneCalendars, enabled: phoneCalendarsSupported && enabled });
}

/** Events from the chosen phone calendars, or nothing when they are off. */
export function usePhoneEvents(from: Date, to: Date) {
  const settings = usePhoneSettings().data;
  const on = !!settings?.enabled && settings.calendarIds.length > 0;
  const calendars = usePhoneCalendars(on);
  const ids = settings?.calendarIds ?? [];
  const events = useQuery({
    queryKey: ['phone', 'events', ids.join(','), from.getTime(), to.getTime()],
    queryFn: () => listPhoneEvents(ids, from, to),
    enabled: phoneCalendarsSupported && on,
  });
  return on ? { events: events.data, calendars: calendars.data } : { events: [], calendars: [] };
}

/** The person's own trial or paid plan, null when they have none. */
export function useMySubscription() {
  const repo = useRepo();
  const { session, sampleMode } = useAuth();
  return useQuery({
    queryKey: ['plan', 'subscription', sampleMode ? 'sample' : session?.user.id],
    queryFn: () => repo.mySubscription(),
    enabled: sampleMode || !!session,
  });
}

/** The plan, the launch offer date and any promo code, for the Me tab and the plans page. */
export function usePlanDetails() {
  const repo = useRepo();
  const { session, sampleMode } = useAuth();
  return useQuery({
    queryKey: ['plan', 'details', sampleMode ? 'sample' : session?.user.id],
    queryFn: () => repo.planDetails(),
    enabled: sampleMode || !!session,
  });
}

export function useRedeemPromoCode() {
  const repo = useRepo();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (code: string) => repo.redeemPromoCode(code),
    onSuccess: () => client.invalidateQueries({ queryKey: ['plan'] }),
  });
}

/** What deleting your account would do, for the warning on the Me tab. */
export function useAccountDeletionPreview(enabled: boolean) {
  const repo = useRepo();
  return useQuery({ queryKey: ['account', 'deletion-preview'], queryFn: () => repo.accountDeletionPreview(), enabled });
}

export function useDeleteMyAccount() {
  const repo = useRepo();
  return useMutation({ mutationFn: () => repo.deleteMyAccount() });
}
