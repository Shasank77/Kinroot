import { Pressable } from '@/components/ui/Press';
import { SymbolView } from '@/components/ui/SymbolView';
import { Fragment, useState, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { AppText, AvatarStack, Card, CheckBox, CrossOutText, Chevron, ICONS, Picture, Reveal } from '@/components/ui';
import type { PersonName } from '@/data/types';
import { formatTimeLeft } from '@/domain/nextUp';
import { startOfDay } from '@/domain/recurrence';
import { joinNames } from '@/domain/tasks';
import { formatDayLabel, isOn, isOver, nowLineAt, planProgress, planTime, planTimeParts, type TimelineItem } from '@/domain/timeline';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

import { NowLine, PlanRail, shapeHeight } from './PlanRail';
import { PlanSteps, type PlanStepTicks } from './PlanSteps';

/** Phones narrower than this, such as the first iPhone SE. */
const NARROW = 360;

/** From this text size on, the times go beside the names. */
const LARGE_TEXT = 1.3;

/** Finished plans shrink, so what is left of the day isn't far down. */
const FINISHED_HEIGHT = 72;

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
  /** Keeps the shapes short, where several days are under each other. */
  compact?: boolean;
  /** Offers to add an event on a day with nothing planned. */
  onAddEvent?: () => void;
}

export function TimelineList({ items, day, people, ticks, onOpenEvent, onOpenActivity, onOpenWorkout, onOpenTask, onOpenRoutine, onOpenTimeOff, emptyText = 'Nothing planned.', emptyPicture, compact, onAddEvent }: TimelineListProps) {
  const theme = useTheme();
  const [openRoutine, setOpenRoutine] = useState<string | null>(null);
  const now = useNow();
  const { width, fontScale } = useWindowDimensions();
  const timesAside = fontScale < LARGE_TEXT && width >= NARROW;
  // Only today has a line for the time.
  const lineAt = nowLineAt(items, day, now);
  // The plan that is on now, the last of them if there are more, points at the time instead of a line between plans.
  const on = lineAt === null ? -1 : items.reduce((last, item, index) => (isOn(item, now) ? index : last), -1);
  const line = on === -1 ? lineAt : null;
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
            style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs, minHeight: 44 }}>
            <SymbolView name={ICONS.add} tintColor={theme.colours.primary} size={18} />
            <AppText colour={theme.colours.primary}>Add event</AppText>
          </Pressable>
        ) : null}
      </View>
    );
  }
  return (
    <View>
      {items.map((item, index) => {
        const names = item.memberIds.map(memberName).filter(Boolean) as string[];
        // A routine's first person is whose it is; the rest help with its steps.
        const helpers = item.memberIds.slice(1).map(memberName).filter(Boolean) as string[];
        const time = planTime(item, day);
        const aside = planTimeParts(item, day);
        // Workouts and phone calendars are never shown to anyone else.
        const routine = item.routineId ? ticks?.routine(item.routineId) : undefined;
        const over = !!item.done || isOver(item, now) || (!!routine && !!item.steps && routine.done >= item.steps);
        const progress = planProgress(item, day, now);
        const shape = shapeHeight(compact ? 0 : progress.minutes);
        const height = over ? Math.min(shape, FINISHED_HEIGHT) : shape;
        // How long it takes, or what is left of it.
        const length = !item.end || item.allDay ? null : isOn(item, now) ? `${formatTimeLeft(item.end, now)} left` : formatTimeLeft(item.end, item.start);
        const when = [timesAside ? aside.rest : time, length?.replace(/ /g, '\u00a0')].filter(Boolean).join(' · ');
        const stepsOpen = !!routine && openRoutine === item.key;
        const canTick = !!item.taskId && !!ticks?.canTickTask(item.taskId);
        // With more than one person, the circles say who, so the names aren't written out as well.
        const faces = item.memberIds.flatMap((id) => people.get(id) ?? []);
        const circles = faces.length > 1 ? faces : [];
        const isPrivate = item.kind === 'workout' || item.kind === 'phone' || !!item.isPrivate;
        const checklist = item.checklist;
        const detail = [
          item.place,
          item.kind === 'task' ? (item.done ? 'Task done' : item.late ? 'Late task' : 'Task') : null,
          item.kind === 'routine' ? `Routine, ${routine ? `${routine.done} of ${item.steps} done` : item.steps === 1 ? '1 step' : `${item.steps} steps`}` : null,
          item.kind === 'routine' && helpers.length && !circles.length ? `${joinNames(helpers)} ${helpers.length === 1 ? 'helps' : 'help'}` : null,
          (item.kind === 'event' || item.kind === 'task') && !isPrivate && names.length && !circles.length ? names.join(', ') : null,
          item.kind === 'activity' && item.helperId && !circles.length ? `${memberName(item.helperId) ?? 'Someone'} helps` : null,
          checklist && !ticks ? (checklist.length === 1 ? '1 step' : `${checklist.length} steps`) : null,
          item.kind === 'phone' ? item.source : null,
          isPrivate ? 'Only you see this' : null,
        ]
          .filter(Boolean)
          .join(' · ');
        // The name comes first. Without times down the left, the time leads instead.
        const whenText = when ? (
          <AppText variant="caption" muted>
            {when}
          </AppText>
        ) : null;
        const content = (
          <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center', minHeight: height }}>
            <View style={{ flex: 1, minWidth: 0 }}>
              {timesAside ? null : whenText}
              <CrossOutText variant="subtitle" done={over}>
                {item.title}
              </CrossOutText>
              {timesAside ? whenText : null}
              {detail ? (
                <AppText variant="caption" muted>
                  {detail}
                </AppText>
              ) : null}
            </View>
            {/* On the narrowest phones the title needs the room. */}
            <AvatarStack size={26} members={faces} max={width < NARROW ? 2 : 4} />
            {routine ? <Chevron open={stepsOpen} /> : null}
            {isPrivate ? (
              <SymbolView name={{ ios: 'lock', android: 'lock', web: 'lock' }} tintColor={theme.colours.textMuted} size={16} />
            ) : null}
            {/* Ticks itself once it's over. A task has a box to tap instead. */}
            {over && !canTick ? <CheckBox on round colour={item.colour} /> : null}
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
        const label = `${item.title}, ${time}${circles.length ? `, ${joinNames(circles.map((p) => p.name))}` : ''}${routine ? `, ${routine.done} of ${item.steps} done` : ''}${isOn(item, now) ? `, ${length}` : ''}${isPrivate ? ', only you see this' : ''}${over ? ', finished' : ''}`;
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
            {line === index ? <NowLine now={now} aside={timesAside} last={false} /> : null}
            <PlanRail
              item={item}
              time={timesAside ? aside.time : undefined}
              timeSpoken={!open}
              height={height}
              passed={over ? 1 : progress.passed}
              now={on === index ? now : undefined}
              moving={lineAt !== null && !over && isOn(item, now)}
              last={index === items.length - 1 && line !== items.length}>
              {shown}
              {checklist && ticks ? (
                <PlanSteps
                  title={item.title}
                  steps={checklist}
                  startsOpen={!over && startOfDay(day).getTime() === startOfDay(now).getTime()}
                  {...ticks.plan(item)}
                />
              ) : null}
            </PlanRail>
            {line === items.length && index === items.length - 1 ? <NowLine now={now} aside={timesAside} last /> : null}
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
                <CheckBox on={!!item.done} round colour={item.colour} />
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
