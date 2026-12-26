import { SymbolView } from '@/components/ui/SymbolView';
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { AppText, AvatarStack, Card, CheckBox, Chevron, ICONS, Picture, Reveal, SoftCard, type IconFor } from '@/components/ui';
import type { PersonName } from '@/data/types';
import { startOfDay } from '@/domain/recurrence';
import { joinNames } from '@/domain/tasks';
import { formatClock, formatDayLabel, isOver, nowLineAt, planTime, planTimeParts, type TimelineItem } from '@/domain/timeline';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

import { PlanSteps, type PlanStepTicks } from './PlanSteps';

/** Room for "12:30 pm" down the left. */
const TIME_WIDTH = 60;

/** What kind of plan it is, at a glance. Tasks have a box to tick, and their icon would look like a task that is done. */
const KIND_ICONS: Record<Exclude<TimelineItem['kind'], 'task'>, IconFor> = {
  event: 'calendar',
  work: 'work',
  birthday: 'birthday',
  activity: 'activity',
  phone: 'phone',
  workout: 'workout',
  routine: 'routine',
  off: 'dayOff',
};

/** Phones narrower than this, such as the first iPhone SE. */
const NARROW = 360;

/** From this text size on, the times go back inside the cards. */
const LARGE_TEXT = 1.3;

/** Ticking things off from the list. */
export interface TimelineTicks {
  canTickTask(id: string): boolean;
  onToggleTask(id: string, done: boolean): void;
  /** How far a routine is and its steps, on the day they can be ticked. */
  routine(id: string): { done: number; steps: ReactNode } | undefined;
  /** The steps ticked inside an event or activity on its day. */
  plan(item: TimelineItem): PlanStepTicks;
}

interface TimelineListProps {
  items: TimelineItem[];
  /** The day these are shown under. */
  day: Date;
  people: Map<string, PersonName>;
  ticks?: TimelineTicks;
  onOpenEvent(id: string): void;
  onOpenActivity?: (id: string) => void;
  onOpenWorkout?: (id: string) => void;
  onOpenTask?: (id: string) => void;
  /** Left out for people who can't change routines. */
  onOpenRoutine?: (id: string) => void;
  /** The person's own time off only. */
  onOpenTimeOff?: { memberId: string; open(id: string): void };
  emptyText?: string;
  /** Draws a free day, where the list is the whole page. */
  emptyPicture?: boolean;
  /** Offers to add an event on a day with nothing planned. */
  onAddEvent?: () => void;
}

export function TimelineList({ items, day, people, ticks, onOpenEvent, onOpenActivity, onOpenWorkout, onOpenTask, onOpenRoutine, onOpenTimeOff, emptyText = 'Nothing planned.', emptyPicture, onAddEvent }: TimelineListProps) {
  const theme = useTheme();
  const [openRoutine, setOpenRoutine] = useState<string | null>(null);
  const now = useNow();
  const { width, fontScale } = useWindowDimensions();
  const timesAside = fontScale < LARGE_TEXT;
  // Only today has a line for the time.
  const lineAt = nowLineAt(items, day, now);
  const memberName = (id: string) => people.get(id)?.name;
  if (items.length === 0 && emptyPicture) {
    return (
      <Card>
        <Picture name="free" />
        <AppText muted style={{ textAlign: 'center' }}>
          {emptyText}
        </AppText>
      </Card>
    );
  }
  if (items.length === 0) {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: theme.spacing.sm }}>
        <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} tintColor={theme.colours.textMuted} size={20} />
        <AppText muted style={{ flex: 1 }}>
          {emptyText}
        </AppText>
        {onAddEvent ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Add an event on ${formatDayLabel(day)}`}
            onPress={onAddEvent}
            style={{ minHeight: 44, justifyContent: 'center' }}>
            <AppText colour={theme.colours.primary}>+ Add event</AppText>
          </Pressable>
        ) : null}
      </View>
    );
  }
  return (
    <View style={{ gap: theme.spacing.sm }}>
      {items.map((item, index) => {
        const names = item.memberIds.map(memberName).filter(Boolean) as string[];
        // A routine's first person is whose it is; the rest help with its steps.
        const helpers = item.memberIds.slice(1).map(memberName).filter(Boolean) as string[];
        const time = planTime(item, day);
        const aside = planTimeParts(item, day);
        // Workouts and phone calendars are never shown to anyone else.
        const routine = item.routineId ? ticks?.routine(item.routineId) : undefined;
        const over = isOver(item, now) || (!!routine && !!item.steps && routine.done >= item.steps);
        const stepsOpen = !!routine && openRoutine === item.key;
        const canTick = !!item.taskId && !!ticks?.canTickTask(item.taskId);
        // With more than one person, the circles say who, so the names aren't written out as well.
        const faces = item.memberIds.flatMap((id) => people.get(id) ?? []);
        const circles = faces.length > 1 ? faces : [];
        const isPrivate = item.kind === 'workout' || item.kind === 'phone';
        const checklist = item.checklist;
        const detail = [
          timesAside ? aside.rest : null,
          item.place,
          item.kind === 'task' ? (item.done ? 'Task done' : item.late ? 'Late task' : 'Task') : null,
          item.kind === 'routine' ? `Routine, ${routine ? `${routine.done} of ${item.steps} done` : item.steps === 1 ? '1 step' : `${item.steps} steps`}` : null,
          item.kind === 'routine' && helpers.length && !circles.length ? `${joinNames(helpers)} ${helpers.length === 1 ? 'helps' : 'help'}` : null,
          (item.kind === 'event' || item.kind === 'task') && names.length && !circles.length ? names.join(', ') : null,
          item.kind === 'activity' && item.helperId && !circles.length ? `${memberName(item.helperId) ?? 'Someone'} helps` : null,
          checklist && !ticks ? (checklist.length === 1 ? '1 step' : `${checklist.length} steps`) : null,
          item.kind === 'phone' ? item.source : null,
          isPrivate ? 'Only you see this' : null,
        ]
          .filter(Boolean)
          .join(' · ');
        const content = (
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center', minHeight: 44 }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {timesAside ? null : (
                <AppText variant="caption" muted colour={over ? undefined : theme.colours.softMuted}>
                  {time}
                </AppText>
              )}
              <AppText variant="subtitle" muted={item.done || over} style={item.done ? { textDecorationLine: 'line-through' } : undefined}>
                {item.title}
              </AppText>
              {detail ? (
                <AppText variant="caption" muted colour={over ? undefined : theme.colours.softMuted}>
                  {detail}
                </AppText>
              ) : null}
            </View>
            {/* On the narrowest phones the title needs the room. */}
            <AvatarStack size={26} members={faces} max={width < NARROW ? 2 : 4} />
            {routine ? <Chevron open={stepsOpen} colour={theme.colours.softPrimary} /> : null}
            {isPrivate ? (
              <SymbolView name={{ ios: 'lock', android: 'lock', web: 'lock' }} tintColor={theme.colours.softMuted} size={16} />
            ) : null}
          </View>
        );
        const open = routine
          ? () => setOpenRoutine(stepsOpen ? null : item.key)
          : item.eventId
          ? () => onOpenEvent(item.eventId!)
          : item.activityId && onOpenActivity
            ? () => onOpenActivity(item.activityId!)
            : item.workoutId && onOpenWorkout
              ? () => onOpenWorkout(item.workoutId!)
              : item.taskId && onOpenTask
                ? () => onOpenTask(item.taskId!)
                : item.routineId && onOpenRoutine
                  ? () => onOpenRoutine(item.routineId!)
                  : item.timeOffId && onOpenTimeOff && item.memberIds.includes(onOpenTimeOff.memberId)
                    ? () => onOpenTimeOff.open(item.timeOffId!)
                    : null;
        const label = `${item.title}, ${time}${circles.length ? `, ${joinNames(circles.map((p) => p.name))}` : ''}${routine ? `, ${routine.done} of ${item.steps} done` : ''}${isPrivate ? ', only you see this' : ''}${over ? ', finished' : ''}`;
        const row = open ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={label}
            aria-expanded={routine ? stepsOpen : undefined}
            onPress={open}
            style={canTick ? { flex: 1 } : undefined}>
            {content}
          </Pressable>
        ) : (
          <View style={canTick ? { flex: 1 } : undefined}>
            {content}
          </View>
        );
        const withLine = (shown: ReactNode) => (
          <Fragment key={item.key}>
            {lineAt === index ? <NowLine now={now} aside={timesAside} /> : null}
            <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
              {timesAside ? <TimeAside time={aside.time} kind={item.kind} over={over && !canTick} spoken={!open} /> : null}
              <View style={{ flex: 1, minWidth: 0 }}>
                <SoftCard colour={item.colour} faded={over}>
                  {shown}
                  {checklist && ticks ? (
                    <PlanSteps
                      title={item.title}
                      steps={checklist}
                      startsOpen={!over && startOfDay(day).getTime() === startOfDay(now).getTime()}
                      {...ticks.plan(item)}
                    />
                  ) : null}
                </SoftCard>
              </View>
            </View>
            {lineAt === items.length && index === items.length - 1 ? <NowLine now={now} aside={timesAside} /> : null}
          </Fragment>
        );
        if (canTick) {
          return withLine(
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
              {row}
              <Pressable
                accessibilityRole="checkbox"
                aria-checked={!!item.done}
                accessibilityLabel={`${item.title}, done`}
                onPress={() => ticks!.onToggleTask(item.taskId!, !item.done)}
                style={{ width: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
                <CheckBox on={!!item.done} />
              </Pressable>
            </View>,
          );
        }
        if (!routine) return withLine(row);
        return withLine(
          <View>
            {row}
            {stepsOpen ? (
              // On a plain card, so ticked steps stay easy to read.
              <Reveal
                style={{
                  marginTop: theme.spacing.sm,
                  marginBottom: theme.spacing.xs,
                  paddingHorizontal: theme.spacing.md,
                  borderRadius: theme.radii.md,
                  backgroundColor: theme.colours.surface,
                }}>
                {routine.steps}
                {onOpenRoutine ? (
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onOpenRoutine(item.routineId!)}
                    style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                    <AppText colour={theme.colours.primary}>Edit routine</AppText>
                  </Pressable>
                ) : null}
              </Reveal>
            ) : null}
          </View>,
        );
      })}
    </View>
  );
}

/** When a plan starts and what kind it is, beside its card, with a tick once it's over. */
function TimeAside({ time, kind, over, spoken }: { time: string; kind: TimelineItem['kind']; over: boolean; /** False when the card says the time itself. */ spoken: boolean }) {
  const theme = useTheme();
  return (
    <View
      aria-hidden={!spoken}
      importantForAccessibility={spoken ? 'auto' : 'no-hide-descendants'}
      style={{ width: TIME_WIDTH, paddingTop: theme.spacing.md, gap: 2 }}>
      <AppText variant="caption" muted={over}>
        {time}
      </AppText>
      <View style={{ flexDirection: 'row', gap: theme.spacing.xs }}>
        {kind === 'task' ? null : <SymbolView name={ICONS[KIND_ICONS[kind]]} tintColor={over ? theme.colours.textMuted : theme.colours.primary} size={20} />}
        {over ? <SymbolView name={ICONS.task} tintColor={theme.colours.success} size={20} /> : null}
      </View>
    </View>
  );
}

/** Where the day is up to. */
function NowLine({ now, aside }: { now: Date; aside: boolean }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={`Now, ${formatClock(now)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
      <AppText variant="caption" colour={theme.colours.primary} style={aside ? { width: TIME_WIDTH } : undefined}>
        Now
      </AppText>
      <View style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: theme.colours.primary }} />
    </View>
  );
}
