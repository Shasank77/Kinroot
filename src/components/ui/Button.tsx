import { useRef } from 'react';
import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

interface ButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
}

/** Long enough for a save to start and turn the button off. */
const DOUBLE_TAP_MS = 500;

export function Button({ label, variant = 'primary', loading, disabled, style, onPress, ...rest }: ButtonProps) {
  const theme = useTheme();
  const lastPress = useRef(-Infinity);
  // Deleting is an outline, so it never draws the eye before saving does.
  const background = variant === 'primary' ? theme.colours.primaryFill : variant === 'danger' ? 'transparent' : theme.colours.surfaceMuted;
  const text = { primary: theme.colours.primaryText, secondary: theme.colours.text, danger: theme.colours.danger }[variant];
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      aria-busy={!!loading}
      disabled={inactive}
      onPress={(event) => {
        // On a slow phone a double tap can arrive before a saving button turns off, and would save twice.
        const now = performance.now();
        if (loading !== undefined && now - lastPress.current < DOUBLE_TAP_MS) return;
        lastPress.current = now;
        onPress?.(event);
      }}
      style={(state) => [
        {
          minHeight: 48,
          borderRadius: theme.radii.md,
          paddingHorizontal: theme.spacing.lg,
          paddingVertical: theme.spacing.sm,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: background,
          borderWidth: variant === 'danger' ? 1 : 0,
          borderColor: theme.colours.danger,
          opacity: inactive ? 0.5 : state.pressed ? 0.85 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {loading ? <ActivityIndicator color={text} /> : <AppText variant="subtitle" colour={text} style={{ textAlign: 'center' }}>{label}</AppText>}
    </Pressable>
  );
}
