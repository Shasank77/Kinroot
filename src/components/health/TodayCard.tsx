import { Pressable, View } from 'react-native';

import { AppText, Card, CheckBox, ChoiceChips } from '@/components/ui';
import { useHealthDay } from '@/data/health';
import { errorText } from '@/data/hooks';
import { ENERGY_LEVELS, HABITS } from '@/domain/health';
import { useTheme } from '@/theme';

/** The energy tap and the day's habits. */
export function TodayCard({ today }: { today: Date }) {
  const theme = useTheme();
  const { day, energy, habit, error } = useHealthDay(today);
  return (
    <Card style={{ gap: theme.spacing.md }}>
      <ChoiceChips label="Your energy today" value={day?.energy ?? null} onChange={(level) => energy.mutate(level)} options={ENERGY_LEVELS} />
      {day?.energy === 'low' ? (
        <AppText variant="caption" muted>
          Go easy today. A walk or a stretch is enough.
        </AppText>
      ) : null}
      <View style={{ gap: theme.spacing.xs }}>
        <AppText variant="caption">Habits today</AppText>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.lg }}>
          {HABITS.map(({ habit: name, label }) => {
            const on = !!day?.habits.includes(name);
            return (
              <Pressable
                key={name}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={label}
                onPress={() => habit.mutate({ habit: name, done: !on })}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm, minHeight: 44 }}>
                <CheckBox on={on} />
                <AppText>{label}</AppText>
              </Pressable>
            );
          })}
        </View>
      </View>
      {error ? (
        <AppText variant="caption" colour={theme.colours.danger}>
          {errorText(error)}
        </AppText>
      ) : null}
    </Card>
  );
}
