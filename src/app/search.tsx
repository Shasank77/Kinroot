import { router } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { View } from 'react-native';

import { LoadState } from '@/components/LoadState';
import { AppText, Card, Screen, SymbolView, TextField, type SymbolViewProps } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useActivities, useAllEvents, useMembers, useMyHousehold, usePeople, useRoutines, useShoppingList, useTasks } from '@/data/hooks';
import { can } from '@/domain/access';
import { searchPlans, type FoundPlan } from '@/domain/search';
import { joinNames } from '@/domain/tasks';
import { formatClock, formatDayLabel, formatLongDate } from '@/domain/timeline';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

/** More than this is a sign to type another word. */
const SHOWN = 50;

const KINDS: Record<FoundPlan['kind'], { label: string; icon: SymbolViewProps['name'] }> = {
  event: { label: 'Event', icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' } },
  activity: { label: 'Activity', icon: { ios: 'figure.run', android: 'directions_run', web: 'directions_run' } },
  task: { label: 'Task', icon: { ios: 'checkmark.circle', android: 'task_alt', web: 'task_alt' } },
  routine: { label: 'Routine', icon: { ios: 'repeat', android: 'repeat', web: 'repeat' } },
  birthday: { label: 'Birthday', icon: { ios: 'birthday.cake', android: 'cake', web: 'cake' } },
  shopping: { label: 'Shopping list', icon: { ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' } },
};

/** Finds plans by name, person or note, on what is already on the device. */
export default function SearchScreen() {
  const theme = useTheme();
  const now = useNow();
  const [text, setText] = useState('');
  const query = useDeferredValue(text);
  const me = useMyHousehold().data?.me;
  const people = usePeople();
  const members = useMembers();
  const events = useAllEvents();
  const activities = useActivities();
  const tasks = useTasks();
  const routines = useRoutines();
  const shopping = useShoppingList();
  const seesShopping = can(me, 'shopping', 'view');
  const found = useMemo(
    () =>
      searchPlans(
        query,
        {
          events: events.data ?? [],
          activities: activities.data ?? [],
          tasks: tasks.data ?? [],
          routines: routines.data ?? [],
          shopping: seesShopping ? (shopping.data ?? []) : [],
          people: people ?? [],
          birthdays: members.data ?? [],
        },
        now,
      ),
    [query, events.data, activities.data, tasks.data, routines.data, shopping.data, seesShopping, people, members.data, now],
  );
  const asked = query.trim().length > 0;
  const loading = [events, members, activities, tasks, routines].filter((q) => q.data === undefined);
  const names = new Map((people ?? []).map((p) => [p.id, p.name]));

  return (
    <Screen>
      <TextField
        label="Search plans"
        value={text}
        onChangeText={setText}
        autoFocus
        autoCorrect={false}
        returnKeyType="search"
        placeholder="Dentist, Mia or swimming"
        hint={asked ? undefined : 'Finds events, birthdays, activities, tasks, routines and shopping by name, person or note.'}
      />
      {asked ? (
        <>
          <AppText variant="caption" muted aria-live="polite">
            {found.length > 0 ? `${found.length > SHOWN ? `The first ${SHOWN} of ${found.length}` : found.length} found` : loading.length ? ' ' : `Nothing found for “${query.trim()}”.`}
          </AppText>
          {loading.length ? <LoadState of={loading} /> : null}
          {found.length > 0 ? (
            <Card>
              {found.slice(0, SHOWN).map((plan) => {
                const who = joinNames(plan.memberIds.flatMap((id) => names.get(id) ?? []));
                const detail = [plan.over ? (plan.kind === 'task' ? 'Done' : plan.kind === 'shopping' ? 'In the trolley' : 'Over') : null, KINDS[plan.kind].label, whenText(plan, now), who].filter(Boolean).join(' · ');
                const open = opener(plan, can(me, 'routines', 'edit'));
                return (
                  <Pressable
                    key={plan.key}
                    accessibilityRole={open ? 'button' : undefined}
                    accessibilityLabel={`${plan.title}, ${detail}`}
                    disabled={!open}
                    onPress={open}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 }}>
                    <SymbolView name={KINDS[plan.kind].icon} tintColor={plan.over ? theme.colours.textMuted : theme.colours.primary} size={22} />
                    <View style={{ flex: 1 }}>
                      <AppText muted={plan.over}>{plan.title}</AppText>
                      <AppText variant="caption" muted>
                        {detail}
                      </AppText>
                    </View>
                  </Pressable>
                );
              })}
            </Card>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}

/** Far away dates need their year. */
function whenText({ when, allDay }: FoundPlan, now: Date): string | null {
  if (!when) return null;
  const day = when.getFullYear() === now.getFullYear() ? formatDayLabel(when, now) : formatLongDate(when);
  return allDay ? day : `${day}, ${formatClock(when)}`;
}

function opener({ kind, id }: FoundPlan, editsRoutines: boolean): (() => void) | undefined {
  switch (kind) {
    case 'event':
      return () => router.push({ pathname: '/event/[id]', params: { id } });
    case 'activity':
      return () => router.push({ pathname: '/activity/[id]', params: { id } });
    case 'task':
      return () => router.push({ pathname: '/task/[id]', params: { id } });
    case 'routine':
      return editsRoutines ? () => router.push({ pathname: '/routine/[id]', params: { id } }) : undefined;
    case 'birthday':
      return undefined;
    case 'shopping':
      return () => router.push('/shopping');
  }
}
