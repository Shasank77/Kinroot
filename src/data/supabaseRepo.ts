import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

import { normaliseInviteCode } from '@/domain/memberInput';
import type { MemberKind } from '@/domain/members';

import { FriendlyError, type Household, type HouseholdRepo, type Member, type MemberPatch } from './types';

interface MemberRow {
  id: string;
  household_id: string;
  user_id: string | null;
  name: string;
  kind: MemberKind;
  colour: string;
  birthday: string | null;
  brief_time: string;
  brief_enabled: boolean;
}

interface HouseholdRow {
  id: string;
  name: string;
  time_zone: string;
  state: string | null;
  country: string;
}

const MEMBER_COLUMNS = 'id, household_id, user_id, name, kind, colour, birthday, brief_time, brief_enabled';

export function toMember(row: MemberRow): Member {
  return {
    id: row.id,
    householdId: row.household_id,
    userId: row.user_id,
    name: row.name,
    kind: row.kind,
    colour: row.colour,
    birthday: row.birthday,
    briefTime: row.brief_time.slice(0, 5),
    briefEnabled: row.brief_enabled,
  };
}

function toHousehold(row: HouseholdRow): Household {
  return { id: row.id, name: row.name, timeZone: row.time_zone, state: row.state, country: row.country };
}

function toRow(patch: MemberPatch): Record<string, unknown> {
  const row: Record<string, unknown> = {};
  if (patch.name !== undefined) row.name = patch.name.trim();
  if (patch.kind !== undefined) row.kind = patch.kind;
  if (patch.colour !== undefined) row.colour = patch.colour;
  if (patch.birthday !== undefined) row.birthday = patch.birthday;
  if (patch.briefTime !== undefined) row.brief_time = patch.briefTime;
  if (patch.briefEnabled !== undefined) row.brief_enabled = patch.briefEnabled;
  return row;
}

/** Turns database errors into words a person can act on. */
export function friendly(error: PostgrestError | { message: string; code?: string }): FriendlyError {
  const message = error.message ?? '';
  if (error.code === '23514' || /allows up to/.test(message)) {
    return new FriendlyError(`${message.replace(/\.$/, '')}. Plus and Pro allow more.`);
  }
  if (error.code === '42501') return new FriendlyError('Only adults in the household can do that.');
  if (/invite code/.test(message)) return new FriendlyError(message);
  return new FriendlyError('Something went wrong. Check your connection and try again.');
}

export function createSupabaseRepo(client: SupabaseClient): HouseholdRepo {
  return {
    async myHousehold() {
      const { data: auth } = await client.auth.getUser();
      if (!auth.user) return null;
      const { data, error } = await client
        .from('members')
        .select(`${MEMBER_COLUMNS}, households (id, name, time_zone, state, country)`)
        .eq('user_id', auth.user.id)
        .is('archived_at', null)
        .order('created_at')
        .limit(1)
        .maybeSingle();
      if (error) throw friendly(error);
      if (!data) return null;
      const row = data as unknown as MemberRow & { households: HouseholdRow };
      return { household: toHousehold(row.households), me: toMember(row) };
    },

    async createHousehold(input) {
      const { data, error } = await client.rpc('create_household', {
        household_name: input.name.trim(),
        display_name: input.displayName.trim(),
        tz: input.timeZone,
        household_state: input.state,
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

    async createInvite(householdId, kind, memberId) {
      const { data, error } = await client
        .from('household_invites')
        .insert({ household_id: householdId, kind, member_id: memberId ?? null })
        .select('code')
        .single();
      if (error) throw friendly(error);
      return (data as { code: string }).code;
    },
  };
}
