import { router } from 'expo-router';
import { can, canTickStep } from '@/domain/access';
import { Pressable, View } from 'react-native';

import { AddButton } from '@/components/AddButton';
import { DaysOffCard } from '@/components/family/DaysOffCard';
import { RoutinesCard } from '@/components/family/RoutinesCard';
import { TasksCard } from '@/components/family/TasksCard';
import { LoadState } from '@/components/LoadState';
import { AppText, Avatar, AvatarStack, Button, Card, CardTitle, Columns, ErrorText, Screen, SoftCard } from '@/components/ui';
import {
  errorText,
  useActivities,
  useMembers,
  useMyHousehold,
  usePeople,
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
  const personById = new Map((usePeople() ?? []).map((p) => [p.id, p]));
  const todays = routinesForDay(routines.data ?? [], today);
  const others = (routines.data ?? []).filter((r) => !todays.includes(r));
  const shopping = useShoppingList();
  const toBuy = (shopping.data ?? []).filter((i) => !i.checkedAt);
  const upcoming = useUpcoming();
  const soon = upcoming.data;

  return (
    <Screen title="Family" subtitle={mine ? mine.household.name : 'Schedules, routines, events and shopping'} columns floating={<AddButton />}>
      <Columns
        parts={[
          {
            key: 'tasks',
            node: (
              <TasksCard />
            ),
          },
          {
            key: 'routines',
            node: (
              can(me, 'routines', 'own') ? (
                <>
                  <AppText variant="title">Today’s routines</AppText>
                  <LoadState of={[routines]} />
                  {routines.data && todays.length === 0 ? <AppText muted>No routines today.</AppText> : null}
                  {toggle.error ? <ErrorText variant="body">{errorText(toggle.error)}</ErrorText> : null}
                  {todays.length > 0 ? (
                    <RoutinesCard
                      routines={todays}
                      people={personById}
                      checks={checks.data ?? []}
                      canTick={(routine, item) => canTickStep(me, routine, item)}
                      onToggle={(itemId, done) => toggle.mutate({ itemId, done })}
                      onEdit={can(me, 'routines', 'edit') ? (id) => router.push({ pathname: '/routine/[id]', params: { id } }) : undefined}
                    />
                  ) : null}
                  {others.length > 0 ? (
                    <AppText variant="caption" muted>
                      Not today: {others.map((r) => `${personById.get(r.memberId)?.name ?? 'Someone'}’s ${r.name.toLowerCase()}`).join(', ')}
                    </AppText>
                  ) : null}
                  {can(me, 'routines', 'edit') ? (
                    <Button label="Add a routine" variant="secondary" onPress={() => router.push('/routine/new')} />
                  ) : null}
                </>
              ) : null
            ),
          },
          {
            key: 'activities',
            node: (
              can(me, 'schedules', 'own') ? (
                <Card>
                  <CardTitle>Activities</CardTitle>
                  <LoadState of={[activities]} />
                  {activities.data?.length === 0 ? (
                    <AppText muted>
                      {can(me, 'schedules', 'edit')
                        ? 'Add activities like swimming, sport or school pick-ups, and who helps with each.'
                        : 'No activities to show.'}
                    </AppText>
                  ) : null}
                  {(activities.data ?? []).map((activity) => {
                    const who = personById.get(activity.memberId);
                    const helper = activity.helperMemberId ? personById.get(activity.helperMemberId) : undefined;
                    return (
                      <Pressable
                        key={activity.id}
                        accessibilityRole="button"
                        onPress={() => router.push({ pathname: '/activity/[id]', params: { id: activity.id } })}>
                        <SoftCard colour={who?.colour ?? theme.colours.border}>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
                            <View style={{ flex: 1 }}>
                              <AppText>
                                {who?.name ?? 'Someone'}: {activity.title}
                              </AppText>
                              <AppText variant="caption" colour={theme.colours.softMuted}>
                                {describeRule(parseRule(activity.repeatRule))} at {formatClock(new Date(activity.startsAt))}
                                {helper ? ` · ${helper.name} helps` : ''}
                              </AppText>
                            </View>
                            <AvatarStack members={[who, helper].filter((m) => !!m)} />
                          </View>
                        </SoftCard>
                      </Pressable>
                    );
                  })}
                  {can(me, 'schedules', 'edit') ? (
                    <Button label="Add an activity" variant="secondary" onPress={() => router.push('/activity/new')} />
                  ) : null}
                </Card>
              ) : null
            ),
          },
          {
            key: 'shopping',
            side: true,
            node: (
              can(me, 'shopping', 'view') ? (
                <Pressable accessibilityRole="button" accessibilityHint="Opens the shopping list" onPress={() => router.push('/shopping')}>
                  <Card>
                    <CardTitle>Shopping list</CardTitle>
                    <LoadState of={[shopping]} />
                    {shopping.data ? (
                      <AppText muted>
                        {toBuy.length === 0
                          ? 'Nothing to buy.'
                          : `${toBuy.slice(0, 3).map((i) => i.name).join(', ')}${toBuy.length > 3 ? ` and ${toBuy.length - 3} more` : ''}`}
                      </AppText>
                    ) : null}
                  </Card>
                </Pressable>
              ) : null
            ),
          },
          {
            key: 'off',
            side: true,
            node: (
              <DaysOffCard />
            ),
          },
          {
            key: 'soon',
            side: true,
            node: (
              <Card>
                <CardTitle>Coming up</CardTitle>
                <LoadState of={[upcoming]} />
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
            ),
          },
          {
            key: 'people',
            side: true,
            node: (
              <Card>
                <CardTitle>Household</CardTitle>
                <LoadState of={[members]} />
                {members.data?.map((member) => (
                  <Pressable
                    key={member.id}
                    accessibilityRole="button"
                    accessibilityHint="Opens their details"
                    onPress={() => router.push({ pathname: '/member/[id]', params: { id: member.id } })}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 }}>
                    <Avatar name={member.name} colour={member.colour} emoji={member.emoji} />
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
            ),
          },
        ]}
      />
    </Screen>
  );
}
