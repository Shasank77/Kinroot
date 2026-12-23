import { Pressable, View } from 'react-native';

import { AppText, Card } from '@/components/ui';
import type { Member } from '@/data/types';
import { sortItems, type Routine, type RoutineCheck, type RoutineItem } from '@/domain/family';
import { formatTime } from '@/domain/time';
import { useTheme } from '@/theme';

interface RoutineCardProps {
  routine: Routine;
  members: Map<string, Member>;
  checks: RoutineCheck[];
  canTick(item: RoutineItem): boolean;
  onToggle(itemId: string, done: boolean): void;
  onEdit?: () => void;
}

export function RoutineCard({ routine, members, checks, canTick, onToggle, onEdit }: RoutineCardProps) {
  const theme = useTheme();
  const who = members.get(routine.memberId);
  const ticked = new Set(checks.map((c) => c.routineItemId));
  const done = routine.items.filter((i) => ticked.has(i.id)).length;

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: who?.colour ?? theme.colours.border }} />
        <AppText variant="subtitle" style={{ flex: 1 }}>
          {who?.name ?? 'Someone'}: {routine.name}
        </AppText>
        <AppText variant="caption" muted>
          {done} of {routine.items.length}
        </AppText>
      </View>
      {sortItems(routine.items).map((item) => {
        const on = ticked.has(item.id);
        const mayTick = canTick(item);
        const helper = item.helperMemberId ? members.get(item.helperMemberId)?.name : undefined;
        return (
          <Pressable
            key={item.id}
            disabled={!mayTick}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on, disabled: !mayTick }}
            accessibilityLabel={`${item.title}${item.atTime ? ` at ${formatTime(item.atTime)}` : ''}`}
            onPress={() => onToggle(item.id, !on)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
            <View
              style={{
                width: 24,
                height: 24,
                borderRadius: 6,
                borderWidth: 2,
                borderColor: on ? theme.colours.primary : theme.colours.border,
                backgroundColor: on ? theme.colours.primary : 'transparent',
                alignItems: 'center',
                justifyContent: 'center',
              }}>
              {on ? <AppText colour={theme.colours.primaryText} style={{ lineHeight: 18 }}>✓</AppText> : null}
            </View>
            <View style={{ flex: 1 }}>
              <AppText muted={on} style={on ? { textDecorationLine: 'line-through' } : undefined}>
                {item.title}
              </AppText>
              <AppText variant="caption" muted>
                {[item.atTime ? formatTime(item.atTime) : null, helper ? `${helper} helps` : null].filter(Boolean).join(' · ') || ' '}
              </AppText>
            </View>
          </Pressable>
        );
      })}
      {onEdit ? (
        <Pressable accessibilityRole="button" onPress={onEdit} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <AppText colour={theme.colours.primary}>Edit routine</AppText>
        </Pressable>
      ) : null}
    </Card>
  );
}
