import { SymbolView } from '@/components/ui/SymbolView';
import { Fragment, useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, AvatarStack, CheckBox, Chevron, Picture, Reveal } from '@/components/ui';
import type { PersonName } from '@/data/types';
import { joinNames } from '@/domain/tasks';
import { formatClock, formatDayLabel, isOver, nowLineAt, timeOnDay, type TimelineItem } from '@/domain/timeline';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

/** Ticking things off from the list. */
export interface TimelineTicks {
  canTickTask(id: string): boolean;
  onToggleTask(id: string, done: boolean): void;
  /** How far a routine is and its steps, on the day they can be ticked. */
  routine(id: string): { done: number; steps: ReactNode } | undefined;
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
  // Only today has a line for the time.
  const lineAt = nowLineAt(items, day, now);
  const memberName = (id: string) => people.get(id)?.name;
  if (items.length === 0 && emptyPicture) {
    return (
      <View style={{ gap: theme.spacing.sm }}>
        <Picture name="free" />
        <AppText muted style={{ textAlign: 'center' }}>
          {emptyText}
        </AppText>
      </View>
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
        const over = isOver(item, now);
        const names = item.memberIds.map(memberName).filter(Boolean) as string[];
        // A routine's first person is whose it is; the rest help with its steps.
        const helpers = item.memberIds.slice(1).map(memberName).filter(Boolean) as string[];
        const { time: clock, detail: span } = timeOnDay(item, day);
        // A task or routine without a time can be done at any point in the day.
        const time = item.allDay && (item.kind === 'task' || item.kind === 'routine') ? 'Any time' : clock;
        // Workouts and phone calendars are never shown to anyone else.
        const routine = item.routineId ? ticks?.routine(item.routineId) : undefined;
        const stepsOpen = !!routine && openRoutine === item.key;
        const canTick = !!item.taskId && !!ticks?.canTickTask(item.taskId);
        // The circles say who, so the names aren't written out as well.
        const circles = item.memberIds.length > 1 ? item.memberIds.flatMap((id) => people.get(id) ?? []) : [];
        const isPrivate = item.kind === 'workout' || item.kind === 'phone';
        const detail = [
          span,
          item.place,
          item.kind === 'task' ? (item.done ? 'Task done' : item.late ? 'Late task' : 'Task') : null,
          item.kind === 'routine' ? `Routine, ${routine ? `${routine.done} of ${item.steps} done` : item.steps === 1 ? '1 step' : `${item.steps} steps`}` : null,
          item.kind === 'routine' && helpers.length && !circles.length ? `${joinNames(helpers)} ${helpers.length === 1 ? 'helps' : 'help'}` : null,
          (item.kind === 'event' || item.kind === 'task') && names.length && !circles.length ? names.join(', ') : null,
          item.kind === 'activity' && item.helperId && !circles.length ? `${memberName(item.helperId) ?? 'Someone'} helps` : null,
          item.kind === 'phone' ? item.source : null,
          isPrivate ? 'Only you see this' : null,
        ]
          .filter(Boolean)
          .join(' · ');
        const content = (
          <View style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center', minHeight: 44 }}>
            <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: item.colour, opacity: over ? 0.4 : 1 }} />
            <AppText variant="caption" muted style={{ width: 64 }}>
              {/* Keeps "9:00 am" together when "Until 9:00 am" takes two lines. */}
              {time.replace(/ (?=[ap]m$)/, '\u00a0')}
            </AppText>
            <View style={{ flex: 1 }}>
              <AppText muted={item.done || over} style={item.done ? { textDecorationLine: 'line-through' } : undefined}>
                {item.title}
              </AppText>
              {detail || circles.length ? (
                // The bar can only show one person's colour. Under the title, the circles leave it room on a narrow phone.
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
                  <AvatarStack size={22} members={circles} />
                  <AppText variant="caption" muted style={{ flex: 1 }}>
                    {detail}
                  </AppText>
                </View>
              ) : null}
            </View>
            {routine ? <Chevron open={stepsOpen} /> : null}
            {isPrivate ? (
              <SymbolView name={{ ios: 'lock', android: 'lock', web: 'lock' }} tintColor={theme.colours.textMuted} size={16} />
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
        const label = `${item.title}, ${time}${circles.length ? `, ${joinNames(circles.map((p) => p.name))}` : ''}${routine ? `, ${routine.done} of ${item.steps} done` : ''}${isPrivate ? ', only you see this' : ''}`;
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
            {lineAt === index ? <NowLine now={now} /> : null}
            {shown}
            {lineAt === items.length && index === items.length - 1 ? <NowLine now={now} /> : null}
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
              <Reveal style={{ paddingLeft: theme.spacing.lg, paddingTop: theme.spacing.xs }}>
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

/** Where the day is up to. */
function NowLine({ now }: { now: Date }) {
  const theme = useTheme();
  return (
    <View accessible accessibilityLabel={`Now, ${formatClock(now)}`} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
      <AppText variant="caption" colour={theme.colours.primary}>
        Now
      </AppText>
      <View style={{ flex: 1, height: 2, borderRadius: 1, backgroundColor: theme.colours.primary }} />
    </View>
  );
}
