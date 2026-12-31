import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Avatar, Chevron, Reveal } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import type { PersonName } from '@/data/types';
import { sortItems, type Routine, type RoutineCheck, type RoutineItem } from '@/domain/family';
import { formatTime } from '@/domain/time';
import { useTheme } from '@/theme';

import { RoutineSteps } from './RoutineSteps';

interface RoutineRowsProps {
  routines: Routine[];
  people: Map<string, PersonName>;
  checks: RoutineCheck[];
  canTick(routine: Routine, item: RoutineItem): boolean;
  onToggle(itemId: string, done: boolean): void;
  /** Left out for people who can't change routines. */
  onEdit?: (id: string) => void;
}

/** Today's routines, a row each. A tap opens the steps, as on Today. */
export function RoutineRows({ routines, people, checks, canTick, onToggle, onEdit }: RoutineRowsProps) {
  const theme = useTheme();
  const [openId, setOpenId] = useState<string | null>(null);
  const ticked = new Set(checks.map((c) => c.routineItemId));
  return (
    <>
      {routines.map((routine) => {
        const who = people.get(routine.memberId);
        const open = openId === routine.id;
        const done = routine.items.filter((i) => ticked.has(i.id)).length;
        const all = routine.items.length > 0 && done === routine.items.length;
        const time = sortItems(routine.items)[0]?.atTime;
        const title = `${who?.name ?? 'Someone'}: ${routine.name}`;
        const progress = `${done} of ${routine.items.length} done`;
        return (
          <View key={routine.id}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${title}, ${progress}`}
              aria-expanded={open}
              onPress={() => setOpenId(open ? null : routine.id)}
              style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 52 }}>
              <Avatar name={who?.name ?? '?'} colour={who?.colour ?? theme.colours.textMuted} emoji={who?.emoji} />
              <View style={{ flex: 1 }}>
                <AppText>{title}</AppText>
                <AppText variant="caption" colour={all ? theme.colours.success : theme.colours.textMuted}>
                  {[time ? `From ${formatTime(time)}` : null, all ? 'All done' : progress].filter(Boolean).join(' · ')}
                </AppText>
              </View>
              <Chevron open={open} />
            </Pressable>
            {open ? (
              <Reveal style={{ paddingLeft: theme.spacing.lg }}>
                <RoutineSteps routine={routine} people={people} checks={checks} canTick={(item) => canTick(routine, item)} onToggle={onToggle} />
                {onEdit ? (
                  <Pressable accessibilityRole="button" onPress={() => onEdit(routine.id)} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
                    <AppText colour={theme.colours.primary}>Edit routine</AppText>
                  </Pressable>
                ) : null}
              </Reveal>
            ) : null}
          </View>
        );
      })}
    </>
  );
}
