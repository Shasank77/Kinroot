import { ActivityIndicator, Pressable, type PressableProps } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';

interface ButtonProps extends Omit<PressableProps, 'children'> {
  label: string;
  variant?: 'primary' | 'secondary' | 'danger';
  loading?: boolean;
}

export function Button({ label, variant = 'primary', loading, disabled, style, ...rest }: ButtonProps) {
  const theme = useTheme();
  const background =
    variant === 'primary' ? theme.colours.primary : variant === 'danger' ? theme.colours.danger : theme.colours.surfaceMuted;
  const text = variant === 'secondary' ? theme.colours.text : theme.colours.primaryText;
  const inactive = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      style={(state) => [
        {
          minHeight: 48,
          borderRadius: theme.radii.md,
          paddingHorizontal: theme.spacing.lg,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: background,
          opacity: inactive ? 0.5 : state.pressed ? 0.85 : 1,
        },
        typeof style === 'function' ? style(state) : style,
      ]}
      {...rest}>
      {loading ? <ActivityIndicator color={text} /> : <AppText variant="subtitle" colour={text}>{label}</AppText>}
    </Pressable>
  );
}
