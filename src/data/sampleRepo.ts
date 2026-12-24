import { ACCESS_PRESETS, matchingAccess, type MemberAccess } from '@/domain/access';
import { toDateText, type EventInput } from '@/domain/eventInput';
import type { Challenge } from '@/domain/challenges';
import type { Activity, Routine, RoutineCheck } from '@/domain/family';
import type { HealthDay, HealthSettings, Workout } from '@/domain/health';
import type { RateRule } from '@/domain/pay';
import { findReminder, type ActivityReminder } from '@/domain/reminders';
import type { ShoppingItem } from '@/domain/shopping';
import { canAddDependent, canAddJob, FREE_ACCESS_UNTIL, isPromoCodeShape, planIncludes, type PlanId } from '@/domain/plans';
import { addDays, startOfDay } from '@/domain/recurrence';
import type { FamilyTask, Notice } from '@/domain/tasks';
import type { BusyBlock, CalendarEvent } from '@/domain/timeline';
import type { Job, JobInput, WorkEntry, WorkEntryInput } from '@/domain/work';
import { sampleMembers } from '@/domain/sample';

import {
  FriendlyError,
  type Household,
  type HouseholdRepo,
  type Member,
  type MemberPatch,
  type NewDependent,
  type PromoGrant,
} from './types';

/** An in-memory household, used before Supabase is set up and in tests. */
export function createSampleRepo(options: { plan?: PlanId; empty?: boolean } = {}): HouseholdRepo {
  const plan = options.plan ?? 'plus';
  let promo: PromoGrant | null = null;
  let nextId = 100;
  let household: Household | null = options.empty
    ? null
    : { id: 'h1', name: 'Sample household', timeZone: 'Australia/Sydney', state: 'NSW', country: 'AU', primaryUserId: 'sample-user' };
  let members: Member[] = options.empty
    ? []
    : sampleMembers.map((m) => ({
        id: m.id,
        householdId: 'h1',
        userId: m.kind === 'adult' && m.id === 'm1' ? 'sample-user' : m.kind === 'adult' ? 'sample-user-2' : null,
        name: m.name,
        kind: m.kind,
        colour: m.colour,
        birthday: null,
        briefTime: '06:00',
        briefEnabled: true,
        eveningBriefTime: null,
        remindersEnabled: true,
        reminderMinutes: 15,
        access: m.kind === 'adult' ? ('full' as const) : ('family' as const),
        permissions: ACCESS_PRESETS[m.kind === 'adult' ? 'full' : 'family'],
      }));
  if (!options.empty) {
    const mia = members.find((m) => m.id === 'm3');
    if (mia) mia.birthday = sampleBirthday(new Date());
  }
  let events: CalendarEvent[] = options.empty ? [] : sampleEvents(new Date());
  const busy: BusyBlock[] = options.empty ? [] : sampleBusy(new Date());
  const jobs: Job[] = options.empty ? [] : sampleJobs();
  const archivedJobs = new Set<string>();
  const rates = new Map<string, RateRule[]>(
    options.empty
      ? []
      : [
          [
            'j1',
            [
              { kind: 'saturday', multiplier: 1.25, fixedRate: null },
              { kind: 'sunday', multiplier: 1.5, fixedRate: null },
              { kind: 'public_holiday', multiplier: 2.25, fixedRate: null },
            ],
          ],
        ],
  );
  let work: WorkEntry[] = options.empty ? [] : sampleWork(new Date());
  let activities: Activity[] = options.empty ? [] : sampleActivities(new Date());
  let reminders: ActivityReminder[] = [];
  let routines: Routine[] = options.empty ? [] : sampleRoutines();
  let checks: RoutineCheck[] = [];
  let tasks: FamilyTask[] = options.empty ? [] : sampleTasks(new Date());
  let notices: Notice[] = options.empty ? [] : [{ id: 'n1', title: 'Priya gave you a task', body: 'Book the car service' }];
  let healthSettings: HealthSettings | null = null;
  let workouts: Workout[] = [];
  let challenges: Challenge[] = options.empty ? [] : sampleChallenges(new Date());
  const healthDays = new Map<string, HealthDay>();
  let shopping: ShoppingItem[] = options.empty ? [] : sampleShopping();
  const invites = new Map<string, { householdId: string; kind: 'adult' | 'teen'; memberId?: string; access: MemberAccess }>();

  const find = (id: string) => {
    const member = members.find((m) => m.id === id);
    if (!member) throw new FriendlyError('That person is no longer in the household.');
    return member;
  };

  return {
    async myHousehold() {
      const me = members.find((m) => m.userId === 'sample-user');
      return household && me ? { household, me: { ...me } } : null;
    },
    async createHousehold(input) {
      household = {
        id: 'h1',
        name: input.name.trim(),
        timeZone: input.timeZone,
        state: input.state,
        country: input.country,
        primaryUserId: 'sample-user',
      };
      members = [
        {
          id: `m${nextId++}`,
          householdId: 'h1',
          userId: 'sample-user',
          name: input.displayName.trim(),
          kind: 'adult',
          colour: '#0F766E',
          birthday: null,
          briefTime: '06:00',
          briefEnabled: true,
          eveningBriefTime: null,
          remindersEnabled: true,
          reminderMinutes: 15,
          access: 'full',
          permissions: ACCESS_PRESETS.full,
        },
      ];
      return household.id;
    },
    async joinHousehold(code, displayName) {
      const invite = invites.get(code);
      if (!invite) throw new FriendlyError('This invite code is not valid or has expired.');
      invites.delete(code);
      const member: Member = {
        id: `m${nextId++}`,
        householdId: invite.householdId,
        userId: 'sample-user',
        name: displayName.trim(),
        kind: invite.kind,
        colour: '#8B5CF6',
        birthday: null,
        briefTime: '06:00',
        briefEnabled: true,
        eveningBriefTime: null,
        remindersEnabled: true,
        reminderMinutes: 15,
        access: invite.access,
        permissions: ACCESS_PRESETS[invite.access],
      };
      members.push(member);
      return invite.householdId;
    },
    async listMembers(householdId) {
      return members.filter((m) => m.householdId === householdId).map((m) => ({ ...m }));
    },
    async addDependent(householdId, input: NewDependent) {
      const dependents = members.filter((m) => m.householdId === householdId && m.kind !== 'adult').length;
      if (!canAddDependent(plan, dependents)) {
        throw new FriendlyError('Your plan has room for no more dependents. Plus and Pro allow more.');
      }
      const member: Member = {
        id: `m${nextId++}`,
        householdId,
        userId: null,
        name: input.name.trim(),
        kind: input.kind,
        colour: input.colour,
        birthday: input.birthday,
        briefTime: '06:00',
        briefEnabled: true,
        eveningBriefTime: null,
        remindersEnabled: true,
        reminderMinutes: 15,
        access: 'family',
        permissions: ACCESS_PRESETS.family,
      };
      members.push(member);
      return member;
    },
    async updateMember(id, patch: MemberPatch) {
      const member = find(id);
      if (patch.kind === 'adult' && member.kind !== 'adult') {
        throw new FriendlyError('Adults join with their own login through an invite.');
      }
      Object.assign(member, patch, patch.name ? { name: patch.name.trim() } : {});
      return { ...member };
    },
    async removeMember(id) {
      const member = find(id);
      if (member.userId === 'sample-user') throw new FriendlyError('You cannot remove yourself here.');
      members = members.filter((m) => m.id !== id);
      const without = (ids: string[]) => ids.filter((x) => x !== id);
      const helper = <T extends { helperMemberId: string | null }>(x: T): T => (x.helperMemberId === id ? { ...x, helperMemberId: null } : x);
      tasks = tasks.map((t) => ({ ...t, memberIds: without(t.memberIds) })).filter((t) => t.memberIds.length > 0);
      events = events.map((e) => ({ ...e, memberIds: without(e.memberIds) }));
      activities = activities.filter((a) => a.memberId !== id).map(helper);
      routines = routines.filter((r) => r.memberId !== id).map((r) => ({ ...r, items: r.items.map(helper) }));
    },
    async createInvite(householdId, kind, memberId, options = {}) {
      const code = `SAMPLE${String(nextId++).slice(-2)}`;
      invites.set(code, { householdId, kind, memberId, access: options.access ?? 'family' });
      return code;
    },
    async canInvite() {
      return true;
    },
    async howILeft() {
      return null;
    },
    async leaveHousehold() {
      throw new FriendlyError('Sample mode has no household to leave.');
    },
    async peopleOnMyPlans() {
      return members.map(({ id, name, colour }) => ({ id, name, colour }));
    },

    async myInvites() {
      return [];
    },
    async acceptEmailInvite() {
      throw new FriendlyError('Email invites need a signed-in account.');
    },
    async setMemberPermissions(memberId, permissions) {
      const member = find(memberId);
      if (member.userId && member.userId === household?.primaryUserId) {
        throw new FriendlyError('The primary account holder always has full access.');
      }
      member.permissions = permissions;
      member.access = matchingAccess(permissions) ?? member.access;
    },
    async transferPrimary(memberId) {
      const member = find(memberId);
      if (member.kind !== 'adult' || !member.userId || !household) {
        throw new FriendlyError('Choose an adult in the household with their own sign-in.');
      }
      member.access = 'full';
      member.permissions = ACCESS_PRESETS.full;
      household = { ...household, primaryUserId: member.userId };
    },
    async listEvents(householdId) {
      return events.filter((e) => e.householdId === householdId);
    },
    async busyBlocks() {
      const fromWork = work.map((w) => ({
        memberId: w.memberId,
        startsAt: w.startsAt,
        endsAt: w.endsAt,
        colour: members.find((m) => m.id === w.memberId)?.colour ?? '#0F766E',
      }));
      return [...fromWork, ...busy];
    },
    async getEvent(id) {
      return events.find((e) => e.id === id) ?? null;
    },
    async createEvent(householdId, input: EventInput) {
      const event: CalendarEvent = { ...input, id: `e${nextId++}`, householdId };
      events.push(event);
      return event;
    },
    async updateEvent(id, input) {
      const index = events.findIndex((e) => e.id === id);
      if (index < 0) throw new FriendlyError('That event no longer exists.');
      events[index] = { ...events[index], ...input };
      return events[index];
    },
    async deleteEvent(id) {
      events = events.filter((e) => e.id !== id);
    },
    async myPlan() {
      return promo && Date.now() < Date.parse(promo.endsAt) ? 'pro' : plan;
    },
    async planDetails() {
      return { plan: await this.myPlan(), freeAccessUntil: FREE_ACCESS_UNTIL.toISOString(), promo };
    },
    async mySubscription() {
      return plan === 'free' ? null : { plan, status: 'active' as const, endsAt: null };
    },
    async redeemPromoCode(code) {
      // Sample mode takes any code in the right shape, once.
      if (promo) throw new FriendlyError('You have already used a promo code.');
      if (!isPromoCodeShape(code)) return null;
      const starts = new Date(Math.max(Date.now(), FREE_ACCESS_UNTIL.getTime()));
      const ends = new Date(starts);
      ends.setMonth(ends.getMonth() + 3);
      promo = { plan: 'pro', startsAt: starts.toISOString(), endsAt: ends.toISOString() };
      return promo;
    },
    async accountDeletionPreview() {
      if (!household) return [];
      const others = members.filter((m) => m.userId !== 'sample-user');
      const otherAdults = others.filter((m) => m.kind === 'adult').length;
      return [
        {
          householdId: household.id,
          householdName: household.name,
          deletesHousehold: otherAdults === 0,
          otherAdults,
          teensWithLogin: others.filter((m) => m.kind === 'teen' && m.userId).length,
          dependents: others.filter((m) => !m.userId).length,
        },
      ];
    },
    async deleteMyAccount() {
      throw new FriendlyError('Sample mode has no account to delete.');
    },
    async listJobs(memberId, options) {
      return jobs.filter((j) => j.memberId === memberId && (options?.includeArchived || !archivedJobs.has(j.id)));
    },
    async createJob(householdId, memberId, input: JobInput) {
      if (!canAddJob(plan, jobs.filter((j) => j.memberId === memberId && !archivedJobs.has(j.id)).length)) {
        throw new FriendlyError('Your plan has room for no more jobs or clients. Plus and Pro allow more.');
      }
      const job: Job = { ...input, id: `j${nextId++}`, householdId, memberId };
      jobs.push(job);
      return job;
    },
    async updateJob(id, input) {
      const index = jobs.findIndex((j) => j.id === id);
      if (index < 0) throw new FriendlyError('That job no longer exists.');
      jobs[index] = { ...jobs[index], ...input };
      return jobs[index];
    },
    async archiveJob(id) {
      // Logged work stays, as it does in the database.
      archivedJobs.add(id);
    },
    async listWorkEntries(memberId, from, to) {
      return work
        .filter((w) => w.memberId === memberId && new Date(w.startsAt) < to && new Date(w.endsAt) > from)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    },
    async createWorkEntries(_householdId, memberId, inputs: WorkEntryInput[]) {
      const created = inputs.map((input) => {
        if (!jobs.some((j) => j.id === input.jobId && j.memberId === memberId && !archivedJobs.has(j.id))) {
          throw new FriendlyError('Pick one of your jobs or clients.');
        }
        if (new Date(input.endsAt) <= new Date(input.startsAt)) throw new FriendlyError('The end needs to be after the start.');
        return { ...input, id: `w${nextId++}`, memberId };
      });
      work.push(...created);
      return created;
    },
    async updateWorkEntry(id, input) {
      const index = work.findIndex((w) => w.id === id);
      if (index < 0) throw new FriendlyError('That work entry no longer exists.');
      work[index] = { ...work[index], ...input };
      return work[index];
    },
    async deleteWorkEntry(id) {
      work = work.filter((w) => w.id !== id);
    },
    async listRateRules(jobIds) {
      return new Map(jobIds.map((id) => [id, rates.get(id) ?? []]));
    },
    async saveRateRules(jobId, rules) {
      rates.set(jobId, rules);
    },
    async listActivities(householdId) {
      return activities.filter((a) => a.householdId === householdId);
    },
    async saveActivity(householdId, id, input) {
      if (id) {
        const index = activities.findIndex((a) => a.id === id);
        if (index < 0) throw new FriendlyError('That activity no longer exists.');
        activities[index] = { ...activities[index], ...input };
        return activities[index];
      }
      const activity: Activity = { ...input, id: `a${nextId++}`, householdId };
      activities.push(activity);
      return activity;
    },
    async deleteActivity(id) {
      activities = activities.filter((a) => a.id !== id);
    },
    async listReminders() {
      return reminders;
    },
    async setReminder(_householdId, _memberId, target, setting) {
      const known = findReminder(reminders, target);
      reminders = [...reminders.filter((r) => r !== known), { eventId: null, activityId: null, taskId: null, ...target, ...setting }];
    },
    async listRoutines(householdId) {
      return routines.filter((r) => r.householdId === householdId);
    },
    async saveRoutine(householdId, id, input) {
      const routine: Routine = {
        id: id ?? `r${nextId++}`,
        householdId,
        memberId: input.memberId,
        name: input.name,
        daysOfWeek: input.daysOfWeek,
        active: true,
        items: input.items.map((item) => ({ ...item, id: item.id ?? `i${nextId++}` })),
      };
      routines = id ? routines.map((r) => (r.id === id ? routine : r)) : [...routines, routine];
      return routine;
    },
    async deleteRoutine(id) {
      const routine = routines.find((r) => r.id === id);
      const itemIds = new Set(routine?.items.map((i) => i.id));
      routines = routines.filter((r) => r.id !== id);
      checks = checks.filter((c) => !itemIds.has(c.routineItemId));
    },
    async listRoutineChecks(_householdId, onDate) {
      return checks.filter((c) => c.onDate === onDate);
    },
    async setRoutineCheck(_householdId, itemId, onDate, done, doneBy) {
      checks = checks.filter((c) => !(c.routineItemId === itemId && c.onDate === onDate));
      if (done) checks.push({ routineItemId: itemId, onDate, doneBy });
    },
    async listTasks(householdId) {
      return tasks.filter((t) => t.householdId === householdId);
    },
    async saveTask(householdId, id, input) {
      const known = tasks.find((t) => t.id === id);
      const task: FamilyTask = known
        ? { ...known, ...input }
        : { ...input, id: `t${nextId++}`, householdId, createdBy: members.find((m) => m.userId === 'sample-user')?.id ?? null, doneAt: null, doneBy: null };
      tasks = known ? tasks.map((t) => (t.id === id ? task : t)) : [...tasks, task];
      return task;
    },
    async setTaskDone(id, done) {
      const me = members.find((m) => m.userId === 'sample-user')?.id ?? null;
      tasks = tasks.map((t) => (t.id === id ? { ...t, doneAt: done ? new Date().toISOString() : null, doneBy: done ? me : null } : t));
    },
    async deleteTask(id) {
      tasks = tasks.filter((t) => t.id !== id);
    },
    async listNotices() {
      return notices;
    },
    async markNoticesRead(ids) {
      notices = notices.filter((n) => !ids.includes(n.id));
    },
    async getHealthSettings() {
      return healthSettings;
    },
    async saveHealthSettings(_householdId, memberId, settings) {
      if (!healthSettings && !options.empty) workouts = sampleWorkouts(memberId, new Date());
      healthSettings = settings;
    },
    async deleteHealthData() {
      healthSettings = null;
      workouts = [];
      healthDays.clear();
      challenges = challenges.map((c) => ({ ...c, minutes: c.minutes.filter((m) => m.source !== 'auto') }));
    },
    async listWorkouts(memberId, from, to) {
      return workouts
        .filter((w) => w.memberId === memberId && new Date(w.startsAt) < to && new Date(w.endsAt) > from)
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
    },
    async getWorkout(id) {
      return workouts.find((w) => w.id === id) ?? null;
    },
    async saveWorkout(_householdId, memberId, id, input) {
      if (id && !workouts.some((w) => w.id === id)) throw new FriendlyError('That workout no longer exists.');
      const workout: Workout = { ...input, memberId, id: id ?? `x${nextId++}` };
      workouts = id ? workouts.map((w) => (w.id === id ? workout : w)) : [...workouts, workout];
      return workout;
    },
    async deleteWorkout(id) {
      workouts = workouts.filter((w) => w.id !== id);
    },
    async listChallenges(_householdId, endingFrom) {
      return challenges.filter((c) => c.endsOn >= endingFrom).sort((a, b) => a.endsOn.localeCompare(b.endsOn));
    },
    async saveChallenge(_householdId, _createdBy, id, input) {
      if (!id && !planIncludes(plan, 'pro')) throw new FriendlyError('Starting a family challenge is part of Pro.');
      challenges = id
        ? challenges.map((c) => (c.id === id ? { ...c, ...input } : c))
        : [...challenges, { ...input, id: `x${nextId++}`, minutes: [] }];
    },
    async deleteChallenge(id) {
      challenges = challenges.filter((c) => c.id !== id);
    },
    async addChallengeMinutes({ challengeId, memberId, onDate, minutes }) {
      const row = { id: `x${nextId++}`, memberId, onDate, minutes, source: 'manual' as const };
      challenges = challenges.map((c) => (c.id === challengeId ? { ...c, minutes: [...c.minutes, row] } : c));
    },
    async deleteChallengeMinutes(id) {
      challenges = challenges.map((c) => ({ ...c, minutes: c.minutes.filter((m) => m.id !== id) }));
    },
    async setAutoMinutes(challengeId, memberId, onDate, minutes) {
      const row = { id: `x${nextId++}`, memberId, onDate, minutes, source: 'auto' as const };
      challenges = challenges.map((c) => {
        if (c.id !== challengeId) return c;
        const others = c.minutes.filter((m) => !(m.source === 'auto' && m.memberId === memberId && m.onDate === onDate));
        return { ...c, minutes: minutes > 0 ? [...others, row] : others };
      });
    },
    async getHealthDay(_memberId, onDate) {
      return healthDays.get(onDate) ?? { energy: null, habits: [] };
    },
    async setEnergy(_householdId, memberId, onDate, energy) {
      healthDays.set(onDate, { ...(await this.getHealthDay(memberId, onDate)), energy });
    },
    async setHabit(_householdId, memberId, onDate, habit, done) {
      const day = await this.getHealthDay(memberId, onDate);
      const others = day.habits.filter((h) => h !== habit);
      healthDays.set(onDate, { ...day, habits: done ? [...others, habit] : others });
    },
    async saveQuietWindows() {},
    async listShoppingLists(householdId) {
      return household && household.id === householdId ? [{ id: 'l1', name: 'Shopping', store: null }] : [];
    },
    async listShoppingItems(listId) {
      return shopping.filter((i) => i.listId === listId);
    },
    async addShoppingItem(_householdId, listId, input, addedBy) {
      const item: ShoppingItem = {
        id: `s${nextId++}`,
        listId,
        name: input.name.trim(),
        quantity: input.quantity,
        aisle: input.aisle,
        addedBy,
        checkedAt: null,
        checkedBy: null,
        createdAt: new Date().toISOString(),
      };
      shopping.push(item);
      return item;
    },
    async setShoppingItemChecked(id, checked, by) {
      shopping = shopping.map((i) =>
        i.id === id ? { ...i, checkedAt: checked ? new Date().toISOString() : null, checkedBy: checked ? by : null } : i,
      );
    },
    async setShoppingItemQuantity(id, quantity) {
      shopping = shopping.map((i) => (i.id === id ? { ...i, quantity } : i));
    },
    async deleteShoppingItem(id) {
      shopping = shopping.filter((i) => i.id !== id);
    },
    async clearCheckedItems(listId) {
      shopping = shopping.filter((i) => i.listId !== listId || !i.checkedAt);
    },
    async listPublicHolidays(_country, _state, from, to) {
      // Sample mode knows only the fixed-date national holidays, without substitute days.
      const dates: string[] = [];
      for (let year = from.getFullYear(); year <= to.getFullYear(); year += 1) {
        for (const [m, d] of [[0, 1], [11, 25], [11, 26]]) {
          const date = new Date(year, m, d);
          if (date >= from && date < to) dates.push(toDateText(date));
        }
      }
      return dates;
    },
  };
}

function sampleActivities(today: Date): Activity[] {
  const day = startOfDay(today);
  const base = { householdId: 'h1', notes: null };
  return [
    { ...base, id: 'a1', memberId: 'm3', title: 'Swimming lesson', place: 'Aquatic centre', startsAt: at(day, 16), endsAt: at(day, 16, 45), repeatRule: 'FREQ=WEEKLY;BYDAY=WE', helperMemberId: 'm2' },
    { ...base, id: 'a2', memberId: 'm4', title: 'Homework club', place: 'Library', startsAt: at(day, 15, 30), endsAt: at(day, 17), repeatRule: 'FREQ=WEEKLY;BYDAY=MO', helperMemberId: 'm1' },
  ];
}

function sampleRoutines(): Routine[] {
  return [
    {
      id: 'r1',
      householdId: 'h1',
      memberId: 'm3',
      name: 'Morning',
      daysOfWeek: [1, 2, 3, 4, 5],
      active: true,
      items: [
        { id: 'i1', atTime: '07:00', title: 'Breakfast', helperMemberId: 'm2' },
        { id: 'i2', atTime: '07:30', title: 'Brush teeth', helperMemberId: 'm2' },
        { id: 'i3', atTime: '08:15', title: 'Pack daycare bag', helperMemberId: 'm1' },
      ],
    },
    {
      id: 'r2',
      householdId: 'h1',
      memberId: 'm5',
      name: 'Feeding and walks',
      daysOfWeek: [0, 1, 2, 3, 4, 5, 6],
      active: true,
      items: [
        { id: 'i4', atTime: '07:00', title: 'Breakfast', helperMemberId: 'm4' },
        { id: 'i5', atTime: '18:00', title: 'Evening walk', helperMemberId: 'm4' },
        { id: 'i6', atTime: '18:30', title: 'Dinner', helperMemberId: 'm1' },
      ],
    },
  ];
}

function sampleTasks(today: Date): FamilyTask[] {
  const base = { householdId: 'h1', notes: null, dueTime: null, doneAt: null, doneBy: null };
  return [
    { ...base, id: 't1', title: 'Tidy the lounge before Nan comes', dueOn: toDateText(today), dueTime: '17:00', memberIds: ['m1', 'm2', 'm4'], createdBy: 'm1' },
    { ...base, id: 't2', title: 'Wrap the presents', dueOn: toDateText(addDays(today, 1)), memberIds: ['m2', 'm3'], createdBy: 'm1' },
    { ...base, id: 't3', title: 'Book the car service', dueOn: null, memberIds: ['m1'], createdBy: 'm2' },
  ];
}

/** Halfway through a week, with everyone but the pet taking part. */
function sampleChallenges(today: Date): Challenge[] {
  const day = (n: number) => toDateText(addDays(today, n));
  const row = (id: string, memberId: string, n: number, minutes: number) => ({ id, memberId, onDate: day(n), minutes, source: 'manual' as const });
  return [
    {
      id: 'c1',
      title: 'Move together',
      goalMinutes: 560,
      startsOn: day(-3),
      endsOn: day(3),
      minutes: [row('cm1', 'm1', -3, 30), row('cm2', 'm2', -2, 45), row('cm3', 'm3', -2, 60), row('cm4', 'm4', -1, 50), row('cm5', 'm3', -1, 40), row('cm6', 'm1', -1, 25)],
    },
  ];
}

/** One done and one planned this week, never on today, so today shows a free gap. */
function sampleWorkouts(memberId: string, today: Date): Workout[] {
  const day = startOfDay(today);
  const sinceMonday = (day.getDay() + 6) % 7;
  const list: Workout[] = [];
  if (sinceMonday > 0) {
    const past = addDays(day, -1);
    list.push({ id: 'x1', memberId, title: 'Run', startsAt: at(past, 18), endsAt: at(past, 18, 30), doneAt: at(past, 18, 30) });
  }
  if (sinceMonday < 6) {
    const next = addDays(day, 1);
    list.push({ id: 'x2', memberId, title: 'Strength', startsAt: at(next, 17), endsAt: at(next, 17, 30), doneAt: null });
  }
  return list;
}

function sampleShopping(): ShoppingItem[] {
  const base = { listId: 'l1', aisle: null, checkedAt: null, checkedBy: null, createdAt: new Date().toISOString() };
  return [
    { ...base, id: 's1', name: 'Milk', quantity: '2', addedBy: 'm2' },
    { ...base, id: 's2', name: 'Bread', quantity: null, addedBy: 'm1' },
    { ...base, id: 's3', name: 'Bananas', quantity: '6', addedBy: 'm4' },
    { ...base, id: 's4', name: 'Dog food', quantity: null, addedBy: 'm4' },
    { ...base, id: 's5', name: 'Nappies', quantity: '1 pack', addedBy: 'm2' },
  ];
}

function sampleJobs(): Job[] {
  const base = { householdId: 'h1', memberId: 'm1', currency: 'AUD', payCycleAnchor: null, workType: null };
  return [
    { ...base, id: 'j1', name: 'Corner Cafe', kind: 'employer', payType: 'hourly', baseRate: 29.5, payCycle: 'weekly', colour: '#0F766E' },
    { ...base, id: 'j2', name: 'Harbour St bathroom', kind: 'client', payType: 'fixed_per_job', baseRate: 320, payCycle: 'monthly', colour: '#F59E0B' },
  ];
}

function sampleWork(today: Date): WorkEntry[] {
  const day = startOfDay(today);
  const base = { memberId: 'm1', breakMinutes: 0, fixedAmount: null, status: 'planned' as const, notes: null };
  return [
    { ...base, id: 'w1', jobId: 'j2', kind: 'site_visit', startsAt: at(day, 7), endsAt: at(day, 11), fixedAmount: 320 },
    { ...base, id: 'w2', jobId: 'j1', kind: 'shift', startsAt: at(day, 12), endsAt: at(day, 16), breakMinutes: 30 },
    { ...base, id: 'w3', jobId: 'j1', kind: 'shift', startsAt: at(addDays(day, -6), 12), endsAt: at(addDays(day, -6), 18), breakMinutes: 30, status: 'done' },
  ];
}

function at(day: Date, hours: number, minutes = 0): string {
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes).toISOString();
}

/** A birthday five days from today, three years ago, so the sample shows a countdown. */
function sampleBirthday(today: Date): string {
  const day = addDays(startOfDay(today), 5);
  return `${day.getFullYear() - 3}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;
}

function sampleEvents(today: Date): CalendarEvent[] {
  const day = startOfDay(today);
  const base = { householdId: 'h1', endsAt: null, allDay: false, remindDaysBefore: 0 };
  return [
    { ...base, id: 'e1', title: 'Daycare drop-off', type: 'school', startsAt: at(day, 8, 30), repeatRule: 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR', memberIds: ['m3', 'm2'] },
    { ...base, id: 'e2', title: 'Football training', type: 'event', startsAt: at(day, 16, 30), endsAt: at(day, 17, 30), repeatRule: 'FREQ=WEEKLY;BYDAY=TU,TH', memberIds: ['m4', 'm1'] },
    { ...base, id: 'e4', title: 'Dinner with Nan', type: 'gathering', startsAt: at(addDays(day, 2), 18, 30), endsAt: at(addDays(day, 2), 20, 30), repeatRule: null, memberIds: [] },
  ];
}

function sampleBusy(today: Date): BusyBlock[] {
  const day = startOfDay(today);
  // Sam's work comes from the sample work log; this is Priya's, which Sam cannot see in detail.
  return [
    { memberId: 'm2', startsAt: at(addDays(day, 1), 9), endsAt: at(addDays(day, 1), 15), colour: '#8B5CF6' },
  ];
}
