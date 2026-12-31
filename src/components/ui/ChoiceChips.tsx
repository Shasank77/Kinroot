import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Press';

interface ChoiceChipsProps<T extends string> {
  label: string;
  /** Leaves the label out of sight, for places where the choice speaks for itself. */
  hideLabel?: boolean;
  options: { value: T; label: string; /** Drawn under the words. */ picture?: ReactNode }[];
  value: T | null;
  onChange(value: T): void;
}

export function ChoiceChips<T extends string>({ label, hideLabel, options, value, onChange }: ChoiceChipsProps<T>) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      {hideLabel ? null : <AppText variant="caption">{label}</AppText>}
      <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={option.value}
              accessibilityRole="radio"
              aria-checked={selected}
              onPress={() => onChange(option.value)}
              style={{
                minHeight: 44,
                // A long name wraps inside its chip instead of running off the page.
                maxWidth: '100%',
                justifyContent: 'center',
                gap: theme.spacing.xs,
                paddingHorizontal: theme.spacing.md,
                paddingVertical: option.picture ? theme.spacing.sm : 0,
                borderRadius: option.picture ? theme.radii.md : theme.radii.pill,
                borderWidth: 1,
                borderColor: selected ? theme.colours.primary : theme.colours.outline,
                backgroundColor: selected ? theme.colours.primarySoft : theme.colours.surface,
              }}>
              <AppText colour={selected ? theme.colours.primary : theme.colours.text}>{option.label}</AppText>
              {option.picture}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
