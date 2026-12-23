import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Button, Card, CheckBox } from '@/components/ui';
import { useBusyTimes, useHealthDay, useSaveWorkout, useSleepWindows, useWorkouts } from '@/data/health';
import { errorText, useMembers, useMyHousehold, useTimeline } from '@/data/hooks';
import {
  adultsAwayDuring,
  canEase,
  easierVersion,
  findWorkoutGaps,
  weekProgress,
  workoutMinutes,
  type HealthSettings,
  type Workout,
} from '@/domain/health';
import { addDays, startOfDay } from '@/domain/recurrence';
import { joinNames } from '@/domain/tasks';
import { formatClock, formatDayLabel } from '@/domain/timeline';
import { useTheme } from '@/theme';

/** How many days to look for gaps, and how many to show. */
const DAYS = 7;
const SHOWN = 3;

/** Free gaps for a workout over the next week, each added in one tap. */
export function GapsCard({ now, settings }: { now: Date; settings: HealthSettings }) {
  const theme = useTheme();
  const from = startOfDay(now);
  const to = addDays(from, DAYS);
  const me = useMyHousehold().data?.me;
  const members = useMembers().data ?? [];
  const timeline = useTimeline(from, to);
  const busy = useBusyTimes(timeline.items, from, DAYS);
  const sleep = useSleepWindows(settings);
  const workouts = useWorkouts(from, to);
  const energy = useHealthDay(from).day?.energy ?? null;
  const save = useSaveWorkout();
  const error = timeline.error ?? workouts.error;

  const gaps =
    busy && sleep && workouts.data
      ? findWorkoutGaps(now, from, DAYS, { busy, sleep, workouts: workouts.data, energyToday: energy }).slice(0, SHOWN)
      : undefined;

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <View>
        <AppText variant="subtitle">Free time for a workout</AppText>
        <AppText variant="caption" muted>
          Gaps around your work, sleep and family plans.
        </AppText>
      </View>
      {error ? (
        <AppText colour={theme.colours.danger}>{errorText(error)}</AppText>
      ) : !gaps || !me ? (
        <AppText muted>Looking for gaps…</AppText>
      ) : gaps.length === 0 ? (
        <AppText muted>No free gaps on days without a workout this week.</AppText>
      ) : (
        gaps.map((gap) => {
          const away = adultsAwayDuring(gap, timeline.items ?? [], members, me.id);
          const when = `${formatDayLabel(gap.start, now)}, ${formatClock(gap.start)}`;
          return (
            <View key={gap.start.getTime()} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
              <View style={{ flex: 1 }}>
                <AppText>{when}</AppText>
                <AppText variant="caption" muted>
                  {gap.minutes} min · {gap.title}
                </AppText>
                {away ? (
                  <AppText variant="caption" muted>
                    {joinNames(away)} {away.length === 1 ? 'is' : 'are'} at work then, so check who has the kids.
                  </AppText>
                ) : null}
              </View>
              <Button
                label="Add"
                accessibilityLabel={`Add a ${gap.minutes} minute workout, ${when}`}
                variant="secondary"
                disabled={save.isPending}
                onPress={() =>
                  save.mutate({
                    input: { title: gap.title, startsAt: gap.start.toISOString(), endsAt: gap.end.toISOString(), doneAt: null },
                  })
                }
              />
            </View>
          );
        })
      )}
      {save.error ? <AppText colour={theme.colours.danger}>{errorText(save.error)}</AppText> : null}
    </Card>
  );
}

/** This week's workouts, Monday to Sunday, with a tick for each. */
export function WeekCard({ now }: { now: Date }) {
  const theme = useTheme();
  const today = startOfDay(now);
  const monday = addDays(today, -((today.getDay() + 6) % 7));
  const week = useWorkouts(monday, addDays(monday, 7));
  const energy = useHealthDay(today).day?.energy ?? null;
  const save = useSaveWorkout();
  const list = week.data ?? [];

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <AppText variant="subtitle">This week</AppText>
        {week.data ? (
          <AppText variant="caption" colour={theme.colours.primary}>
            {weekProgress(list)}
          </AppText>
        ) : null}
      </View>
      {week.error ? <AppText colour={theme.colours.danger}>{errorText(week.error)}</AppText> : null}
      {list.map((workout) => (
        <WorkoutRow
          key={workout.id}
          workout={workout}
          now={now}
          busy={save.isPending}
          onTick={() => save.mutate({ id: workout.id, input: { ...workout, doneAt: workout.doneAt ? null : new Date().toISOString() } })}
          onEase={energy === 'low' && canEase(workout, now) ? () => save.mutate({ id: workout.id, input: easierVersion(workout) }) : undefined}
        />
      ))}
      {save.error ? <AppText colour={theme.colours.danger}>{errorText(save.error)}</AppText> : null}
      <Button label="Add a workout" variant="secondary" onPress={() => router.push('/workout/new')} />
    </Card>
  );
}

function WorkoutRow({ workout, now, busy, onTick, onEase }: { workout: Workout; now: Date; busy: boolean; onTick(): void; onEase?: () => void }) {
  const theme = useTheme();
  const start = new Date(workout.startsAt);
  const done = !!workout.doneAt;
  const when = `${formatDayLabel(start, now)}, ${formatClock(start)}`;
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: done, disabled: busy }}
          accessibilityLabel={`${workout.title}, ${when}, done`}
          disabled={busy}
          onPress={onTick}
          style={{ minWidth: 44, minHeight: 44, justifyContent: 'center' }}>
          <CheckBox on={done} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityHint="Change this workout"
          onPress={() => router.push({ pathname: '/workout/[id]', params: { id: workout.id } })}
          style={{ flex: 1, minHeight: 44, justifyContent: 'center' }}>
          <AppText>{workout.title}</AppText>
          <AppText variant="caption" muted>
            {when} · {workoutMinutes(workout)} min
          </AppText>
        </Pressable>
      </View>
      {onEase ? <Button label="Swap for a 15 min walk or stretch" variant="secondary" disabled={busy} onPress={onEase} /> : null}
    </View>
  );
}
