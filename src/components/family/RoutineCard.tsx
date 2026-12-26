import { Pressable, View } from 'react-native';

import { AppText, Avatar, Card, CardTitle } from '@/components/ui';
import { useTheme } from '@/theme';

import { RoutineSteps, type RoutineStepsProps } from './RoutineSteps';

interface RoutineCardProps extends RoutineStepsProps {
  onEdit?: () => void;
}

export function RoutineCard({ routine, people, checks, canTick, onToggle, onEdit }: RoutineCardProps) {
  const theme = useTheme();
  const who = people.get(routine.memberId);
  const ticked = new Set(checks.map((c) => c.routineItemId));
  const done = routine.items.filter((i) => ticked.has(i.id)).length;

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
        <Avatar name={who?.name ?? '?'} colour={who?.colour ?? theme.colours.textMuted} size={28} />
        <CardTitle style={{ flex: 1 }}>
          {who?.name ?? 'Someone'}: {routine.name}
        </CardTitle>
        <AppText variant="caption" muted>
          {done} of {routine.items.length}
        </AppText>
      </View>
      <RoutineSteps routine={routine} people={people} checks={checks} canTick={canTick} onToggle={onToggle} />
      {onEdit ? (
        <Pressable accessibilityRole="button" onPress={onEdit} style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-start' }}>
          <AppText colour={theme.colours.primary}>Edit routine</AppText>
        </Pressable>
      ) : null}
    </Card>
  );
}
