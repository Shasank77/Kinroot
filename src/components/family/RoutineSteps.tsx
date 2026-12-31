import { View } from 'react-native';

import { AppText, AvatarStack, CheckBox } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import type { PersonName } from '@/data/types';
import { sortItems, type Routine, type RoutineCheck, type RoutineItem } from '@/domain/family';
import { formatTime } from '@/domain/time';
import { useTheme } from '@/theme';

export interface RoutineStepsProps {
  routine: Routine;
  people: Map<string, PersonName>;
  checks: RoutineCheck[];
  canTick(item: RoutineItem): boolean;
  onToggle(itemId: string, done: boolean): void;
}

/** A routine's steps, to tick one by one. */
export function RoutineSteps({ routine, people, checks, canTick, onToggle }: RoutineStepsProps) {
  const theme = useTheme();
  const ticked = new Set(checks.map((c) => c.routineItemId));
  return sortItems(routine.items).map((item) => {
    const on = ticked.has(item.id);
    const helper = item.helperMemberId ? people.get(item.helperMemberId) : undefined;
    return (
      <Pressable
        key={item.id}
        disabled={!canTick(item)}
        accessibilityRole="checkbox"
        aria-checked={on}
        accessibilityLabel={`${item.title}${item.atTime ? ` at ${formatTime(item.atTime)}` : ''}`}
        onPress={() => onToggle(item.id, !on)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
        <CheckBox on={on} />
        <View style={{ flex: 1 }}>
          <AppText muted={on} style={on ? { textDecorationLine: 'line-through' } : undefined}>
            {item.title}
          </AppText>
          <AppText variant="caption" muted>
            {[item.atTime ? formatTime(item.atTime) : null, helper ? `${helper.name} helps` : null].filter(Boolean).join(' · ') || ' '}
          </AppText>
        </View>
        <AvatarStack members={helper ? [helper] : []} />
      </Pressable>
    );
  });
}
