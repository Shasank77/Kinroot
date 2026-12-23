import { toDateText, type EventInput } from '@/domain/eventInput';
import type { RateRule } from '@/domain/pay';
import { canAddDependent, canAddJob, type PlanId } from '@/domain/plans';
import { addDays, startOfDay } from '@/domain/recurrence';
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
} from './types';

/** An in-memory household, used before Supabase is set up and in tests. */
export function createSampleRepo(options: { plan?: PlanId; empty?: boolean } = {}): HouseholdRepo {
  const plan = options.plan ?? 'plus';
  let nextId = 100;
  let household: Household | null = options.empty
    ? null
    : { id: 'h1', name: 'Sample household', timeZone: 'Australia/Sydney', state: 'NSW', country: 'AU' };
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
  const invites = new Map<string, { householdId: string; kind: 'adult' | 'teen'; memberId?: string }>();

  const find = (id: string) => {
    const member = members.find((m) => m.id === id);
    if (!member) throw new FriendlyError('That person is no longer in the household.');
    return member;
  };

  return {
    async myHousehold() {
      const me = members.find((m) => m.userId === 'sample-user');
      return household && me ? { household, me } : null;
    },
    async createHousehold(input) {
      household = { id: 'h1', name: input.name.trim(), timeZone: input.timeZone, state: input.state, country: 'AU' };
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
      };
      members.push(member);
      return invite.householdId;
    },
    async listMembers(householdId) {
      return members.filter((m) => m.householdId === householdId);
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
    },
    async createInvite(householdId, kind, memberId) {
      const code = `SAMPLE${String(nextId++).slice(-2)}`;
      invites.set(code, { householdId, kind, memberId });
      return code;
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
      return plan;
    },
    async listJobs(memberId) {
      return jobs.filter((j) => j.memberId === memberId && !archivedJobs.has(j.id));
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

function sampleJobs(): Job[] {
  const base = { householdId: 'h1', memberId: 'm1', currency: 'AUD', payCycleAnchor: null };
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
    { ...base, id: 'e3', title: 'Walk Biscuit', type: 'event', startsAt: at(day, 18), repeatRule: 'FREQ=DAILY', memberIds: ['m5', 'm4'] },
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
