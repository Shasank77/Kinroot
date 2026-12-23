import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

export interface DateFieldProps {
  label: string;
  /** YYYY-MM-DD, or empty when nothing is picked. */
  value: string;
  onChange(value: string): void;
  /** Lets people empty the field again. */
  optional?: boolean;
  /** The latest date to offer, as YYYY-MM-DD. */
  max?: string;
  error?: string;
  hint?: string;
}

export interface TimeFieldProps {
  label: string;
  /** HH:MM in 24-hour time, or empty. Text like "5:00 pm" is understood too. */
  value: string;
  onChange(value: string): void;
  optional?: boolean;
  error?: string;
  hint?: string;
}

interface FieldFrameProps {
  label: string;
  /** Shown beside the label, such as the weekday of the picked date. */
  detail?: string;
  error?: string;
  hint?: string;
  onClear?: () => void;
  children: ReactNode;
}

/** The label, clear button and message around a date or time field. */
export function FieldFrame({ label, detail, error, hint, onClear, children }: FieldFrameProps) {
  const theme = useTheme();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.sm }}>
        <AppText variant="caption">{label}</AppText>
        {onClear ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`Clear ${label}`} hitSlop={14} onPress={onClear}>
            <AppText variant="caption" colour={theme.colours.primary}>
              Clear
            </AppText>
          </Pressable>
        ) : detail ? (
          <AppText variant="caption" muted>
            {detail}
          </AppText>
        ) : null}
      </View>
      {children}
      {error ? (
        <AppText variant="caption" colour={theme.colours.danger}>
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" muted>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
