import { router } from 'expo-router';
import { can, canTickStep } from '@/domain/access';
import { Pressable, View } from 'react-native';

import { RoutineCard } from '@/components/family/RoutineCard';
import { TasksCard } from '@/components/family/TasksCard';
import { AppText, Avatar, AvatarStack, Button, Card, ErrorText, Screen } from '@/components/ui';
import {
  errorText,
  useActivities,
  useMembers,
  useMyHousehold,
  useRoutineChecks,
  useRoutines,
  useShoppingList,
  useToggleCheck,
  useUpcoming,
} from '@/data/hooks';
import { routinesForDay } from '@/domain/family';
import { MEMBER_KINDS } from '@/domain/members';
import { describeRule, parseRule } from '@/domain/recurrence';
import { formatClock, formatDayLabel } from '@/domain/timeline';
import { countdown } from '@/domain/upcoming';
import { useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

const kindLabel = new Map(MEMBER_KINDS.map((k) => [k.kind, k.label]));

export default function FamilyScreen() {
  const theme = useTheme();
  const mine = useMyHousehold().data;
  const members = useMembers();
  const me = mine?.me;
  const today = useToday();
  const routines = useRoutines();
  const checks = useRoutineChecks(today);
  const toggle = useToggleCheck(today);
  const activities = useActivities();
  const memberById = new Map((members.data ?? []).map((m) => [m.id, m]));
  const todays = routinesForDay(routines.data ?? [], today);
  const others = (routines.data ?? []).filter((r) => !todays.includes(r));
  const shopping = useShoppingList();
  const toBuy = (shopping.items ?? []).filter((i) => !i.checkedAt);
  const soon = useUpcoming();

  return (
    <Screen title="Family" subtitle={mine ? mine.household.name : 'Schedules, routines, events and shopping'}>
      <Card>
        <AppText variant="subtitle">Household</AppText>
        {members.isLoading ? <AppText muted>Loading…</AppText> : null}
        {members.data?.map((member) => (
          <Pressable
            key={member.id}
            accessibilityRole="button"
            accessibilityHint="Opens their details"
            onPress={() => router.push({ pathname: '/member/[id]', params: { id: member.id } })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 }}>
            <Avatar name={member.name} colour={member.colour} />
            <View style={{ flex: 1 }}>
              <AppText>
                {member.name}
                {member.id === mine?.me.id ? ' (you)' : ''}
              </AppText>
              <AppText variant="caption" muted>
                {kindLabel.get(member.kind)}
                {member.kind === 'teen' && member.userId ? ' · has a login' : ''}
              </AppText>
            </View>
          </Pressable>
        ))}
        {can(me, 'people', 'edit') ? (
          <Button label="Manage users" variant="secondary" onPress={() => router.push('/users')} />
        ) : null}
      </Card>
      <TasksCard />
      {can(me, 'routines', 'own') ? (
        <>
          <AppText variant="title">Today’s routines</AppText>
          {routines.isLoading ? <AppText muted>Loading…</AppText> : null}
          {!routines.isLoading && todays.length === 0 ? <AppText muted>No routines today.</AppText> : null}
          {toggle.error ? <ErrorText variant="body">{errorText(toggle.error)}</ErrorText> : null}
          {todays.map((routine) => (
            <RoutineCard
              key={routine.id}
              routine={routine}
              members={memberById}
              checks={checks.data ?? []}
              canTick={(item) => canTickStep(me, routine, item)}
              onToggle={(itemId, done) => toggle.mutate({ itemId, done })}
              onEdit={can(me, 'routines', 'edit') ? () => router.push({ pathname: '/routine/[id]', params: { id: routine.id } }) : undefined}
            />
          ))}
          {others.length > 0 ? (
            <AppText variant="caption" muted>
              Not today: {others.map((r) => `${memberById.get(r.memberId)?.name ?? 'Someone'}'s ${r.name.toLowerCase()}`).join(', ')}
            </AppText>
          ) : null}
          {can(me, 'routines', 'edit') ? (
            <Button label="Add a routine" variant="secondary" onPress={() => router.push('/routine/new')} />
          ) : null}
        </>
      ) : null}

      {can(me, 'schedules', 'own') ? (
        <Card>
          <AppText variant="subtitle">Activities</AppText>
          {activities.isLoading ? <AppText muted>Loading…</AppText> : null}
          {!activities.isLoading && (activities.data ?? []).length === 0 ? (
            <AppText muted>
              {can(me, 'schedules', 'edit')
                ? 'Add activities like swimming, sport or school pick-ups, and who helps with each.'
                : 'No activities to show.'}
            </AppText>
          ) : null}
          {(activities.data ?? []).map((activity) => {
            const who = memberById.get(activity.memberId);
            const helper = activity.helperMemberId ? memberById.get(activity.helperMemberId) : undefined;
            return (
              <Pressable
                key={activity.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/activity/[id]', params: { id: activity.id } })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 }}>
                <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: who?.colour ?? theme.colours.border }} />
                <View style={{ flex: 1 }}>
                  <AppText>
                    {who?.name ?? 'Someone'}: {activity.title}
                  </AppText>
                  <AppText variant="caption" muted>
                    {describeRule(parseRule(activity.repeatRule))} at {formatClock(new Date(activity.startsAt))}
                    {helper ? ` · ${helper.name} helps` : ''}
                  </AppText>
                </View>
                <AvatarStack members={[who, helper].filter((m) => !!m)} />
              </Pressable>
            );
          })}
          {can(me, 'schedules', 'edit') ? (
            <Button label="Add an activity" variant="secondary" onPress={() => router.push('/activity/new')} />
          ) : null}
        </Card>
      ) : null}

      {can(me, 'shopping', 'view') ? (
        <Pressable accessibilityRole="button" accessibilityHint="Opens the shopping list" onPress={() => router.push('/shopping')}>
          <Card>
            <AppText variant="subtitle">Shopping list</AppText>
            <AppText muted>
              {shopping.isLoading
                ? 'Loading…'
                : toBuy.length === 0
                  ? 'Nothing to buy.'
                  : `${toBuy.slice(0, 3).map((i) => i.name).join(', ')}${toBuy.length > 3 ? ` and ${toBuy.length - 3} more` : ''}`}
            </AppText>
          </Card>
        </Pressable>
      ) : null}
      <Card>
        <AppText variant="subtitle">Coming up</AppText>
        {!soon ? <AppText muted>Loading…</AppText> : null}
        {soon && soon.length === 0 ? (
          <AppText muted>No birthdays or yearly events in the next 30 days. Add birthdays on each person’s details.</AppText>
        ) : null}
        {soon?.map((item) => (
          <View key={item.key} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
            <View style={{ flex: 1 }}>
              <AppText>
                {item.title}
                {item.age ? ` (${item.age})` : ''}
              </AppText>
              <AppText variant="caption" muted>
                {formatDayLabel(item.date)}
              </AppText>
            </View>
            <AppText variant="caption" colour={item.remindNow ? theme.colours.primary : theme.colours.textMuted}>
              {countdown(item.daysAway)}
            </AppText>
          </View>
        ))}
      </Card>
    </Screen>
  );
}
