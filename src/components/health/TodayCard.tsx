import { View } from 'react-native';

import { AppText, Card, CheckBox, ChoiceChips, ErrorText, ProgressRing } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useHealthDay } from '@/data/health';
import { errorText } from '@/data/hooks';
import { ENERGY_LEVELS, HABITS } from '@/domain/health';
import { useTheme } from '@/theme';

/** The energy tap and the day's habits. */
export function TodayCard({ today }: { today: Date }) {
  const theme = useTheme();
  const { day, energy, habit, error } = useHealthDay(today);
  const done = HABITS.filter(({ habit: name }) => day?.habits.includes(name)).length;
  return (
    <Card style={{ gap: theme.spacing.md }}>
      <ChoiceChips label="Your energy today" value={day?.energy ?? null} onChange={(level) => energy.mutate(level)} options={ENERGY_LEVELS} />
      {day?.energy === 'low' ? (
        <AppText variant="caption" muted>
          Go easy today. A walk or a stretch is enough.
        </AppText>
      ) : null}
      <View style={{ gap: theme.spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View>
            <AppText variant="caption">Habits today</AppText>
            <AppText variant="caption" muted>{`${done} of ${HABITS.length} done`}</AppText>
          </View>
          <ProgressRing label="Habits today" done={done} total={HABITS.length} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.lg }}>
          {HABITS.map(({ habit: name, label }) => {
            const on = !!day?.habits.includes(name);
            return (
              <Pressable
                key={name}
                accessibilityRole="checkbox"
                aria-checked={on}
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
        <ErrorText>
          {errorText(error)}
        </ErrorText>
      ) : null}
    </Card>
  );
}
