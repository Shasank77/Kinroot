import { View } from 'react-native';

import { WEEKDAYS } from '@/domain/family';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Press';

interface DayChipsProps {
  label: string;
  /** 0 = Sunday. */
  value: number[];
  onChange(days: number[]): void;
}

const ORDER = [1, 2, 3, 4, 5, 6, 0]; // Monday first

/** Days of the week to tick, any number of them. */
export function DayChips({ label, value, onChange }: DayChipsProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="caption">{label}</AppText>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {ORDER.map((day) => {
          const on = value.includes(day);
          return (
            <Pressable
              key={day}
              accessibilityRole="checkbox"
              aria-checked={on}
              accessibilityLabel={WEEKDAYS[day]}
              onPress={() => onChange(on ? value.filter((x) => x !== day) : [...value, day])}
              style={{
                minWidth: 48,
                minHeight: 44,
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: theme.radii.pill,
                borderWidth: 1,
                borderColor: on ? theme.colours.primary : theme.colours.outline,
                backgroundColor: on ? theme.colours.primarySoft : theme.colours.surface,
              }}>
              <AppText colour={on ? theme.colours.primary : theme.colours.text}>{WEEKDAYS[day]}</AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
