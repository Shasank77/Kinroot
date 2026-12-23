import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js';

import type { EventInput } from '@/domain/eventInput';
import { normaliseInviteCode } from '@/domain/memberInput';
import type { MemberKind } from '@/domain/members';
import type { CalendarEvent, EventType } from '@/domain/timeline';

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

interface EventRow {
  id: string;
  household_id: string;
  title: string;
  type: EventType;
  starts_at: string;
  ends_at: string | null;
  all_day: boolean;
  repeat_rule: string | null;
  member_ids: string[];
  remind_days_before: number;
}

const EVENT_COLUMNS = 'id, household_id, title, type, starts_at, ends_at, all_day, repeat_rule, member_ids, remind_days_before';

export function toEvent(row: EventRow): CalendarEvent {
  return {
    id: row.id,
    householdId: row.household_id,
    title: row.title,
    type: row.type,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    allDay: row.all_day,
    repeatRule: row.repeat_rule,
    memberIds: row.member_ids ?? [],
    remindDaysBefore: row.remind_days_before,
  };
}

function eventRow(input: EventInput) {
  return {
    title: input.title,
    type: input.type,
    starts_at: input.startsAt,
    ends_at: input.endsAt,
    all_day: input.allDay,
    repeat_rule: input.repeatRule,
    member_ids: input.memberIds,
    remind_days_before: input.remindDaysBefore,
  };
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
      if (error) throw friendly(error);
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

    async updateEvent(id, input) {
      const { data, error } = await client.from('events').update(eventRow(input)).eq('id', id).select(EVENT_COLUMNS).single();
      if (error) throw friendly(error);
      return toEvent(data as EventRow);
    },

    async deleteEvent(id) {
      const { error } = await client.from('events').delete().eq('id', id);
      if (error) throw friendly(error);
    },
  };
}
