import { Pressable, View } from 'react-native';

import { AppText } from '@/components/ui';
import { joinNames } from '@/domain/tasks';
import { timeOnDay, type TimelineItem } from '@/domain/timeline';
import { useTheme } from '@/theme';

interface TimelineListProps {
  items: TimelineItem[];
  /** The day these are shown under. */
  day: Date;
  memberName(id: string): string | undefined;
  onOpenEvent(id: string): void;
  onOpenActivity?: (id: string) => void;
  onOpenWorkout?: (id: string) => void;
  onOpenTask?: (id: string) => void;
  /** Left out for people who can't change routines. */
  onOpenRoutine?: (id: string) => void;
  /** The person's own time off only. */
  onOpenTimeOff?: { memberId: string; open(id: string): void };
  emptyText?: string;
}

export function TimelineList({ items, day, memberName, onOpenEvent, onOpenActivity, onOpenWorkout, onOpenTask, onOpenRoutine, onOpenTimeOff, emptyText = 'Nothing planned.' }: TimelineListProps) {
  const theme = useTheme();
  if (items.length === 0) return <AppText muted>{emptyText}</AppText>;
  return (
    <View style={{ gap: theme.spacing.sm }}>
      {items.map((item) => {
        const names = item.memberIds.map(memberName).filter(Boolean) as string[];
        // A routine's first person is whose it is; the rest help with its steps.
        const helpers = item.memberIds.slice(1).map(memberName).filter(Boolean) as string[];
        const { time: clock, detail: span } = timeOnDay(item, day);
        // A task or routine without a time can be done at any point in the day.
        const time = item.allDay && (item.kind === 'task' || item.kind === 'routine') ? 'Any time' : clock;
        const detail = [
          span,
          item.kind === 'task' ? (item.done ? 'Task done' : item.late ? 'Late task' : 'Task') : null,
          item.kind === 'routine' ? `Routine, ${item.steps === 1 ? '1 step' : `${item.steps} steps`}` : null,
          item.kind === 'routine' && helpers.length ? `${joinNames(helpers)} ${helpers.length === 1 ? 'helps' : 'help'}` : null,
          (item.kind === 'event' || item.kind === 'task') && names.length ? names.join(', ') : null,
          item.kind === 'activity' && item.helperId ? `${memberName(item.helperId) ?? 'Someone'} helps` : null,
          item.kind === 'phone' ? item.source : null,
          item.kind === 'workout' ? 'Only you see this' : null,
        ]
          .filter(Boolean)
          .join(' · ');
        const content = (
          <View style={{ flexDirection: 'row', gap: theme.spacing.md, alignItems: 'center', minHeight: 44 }}>
            <View style={{ width: 4, alignSelf: 'stretch', borderRadius: 2, backgroundColor: item.colour }} />
            <AppText variant="caption" muted style={{ width: 64 }}>
              {/* Keeps "9:00 am" together when "Until 9:00 am" takes two lines. */}
              {time.replace(/ (?=[ap]m$)/, '\u00a0')}
            </AppText>
            <View style={{ flex: 1 }}>
              <AppText muted={item.done} style={item.done ? { textDecorationLine: 'line-through' } : undefined}>
                {item.title}
              </AppText>
              {detail ? (
                <AppText variant="caption" muted>
                  {detail}
                </AppText>
              ) : null}
            </View>
          </View>
        );
        const open = item.eventId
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
        return open ? (
          <Pressable key={item.key} accessibilityRole="button" accessibilityLabel={`${item.title}, ${time}`} onPress={open}>
            {content}
          </Pressable>
        ) : (
          <View key={item.key}>{content}</View>
        );
      })}
    </View>
  );
}
