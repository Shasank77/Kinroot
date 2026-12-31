import { useRef, type ComponentRef, type ReactNode } from 'react';
import { View } from 'react-native';

import { useErrorSpot } from '@/lib/revealError';
import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { ErrorText } from './ErrorText';
import { Pressable } from './Press';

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
  /** Lets the field point at the message under it. */
  noteId?: string;
  /** Puts the cursor in the field, where the platform can. */
  focus?: () => void;
  children: ReactNode;
}

/** The label, clear button and message around a date or time field. */
export function FieldFrame({ label, detail, error, hint, onClear, noteId, focus, children }: FieldFrameProps) {
  const theme = useTheme();
  const frame = useRef<ComponentRef<typeof View>>(null);
  useErrorSpot(frame, !!error, focus);
  return (
    <View ref={frame} style={{ gap: theme.spacing.xs }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.sm }}>
        <AppText variant="caption">{label}</AppText>
        {onClear ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${label}`}
            hitSlop={14}
            onPress={onClear}
            // The web ignores hitSlop, so padding that takes no room makes the word easier to tap there.
            style={{ paddingTop: 14, marginTop: -14, paddingBottom: theme.spacing.xs, marginBottom: -theme.spacing.xs, paddingLeft: 16, marginLeft: -16 }}>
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
        <ErrorText nativeID={noteId}>
          {error}
        </ErrorText>
      ) : hint ? (
        <AppText nativeID={noteId} variant="caption" muted>
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}
