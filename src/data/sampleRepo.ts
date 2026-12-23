import { canAddDependent, type PlanId } from '@/domain/plans';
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
  };
}
