import { Text, type TextProps } from 'react-native';

import { useTheme, type TypeVariant } from '@/theme';

export interface AppTextProps extends TextProps {
  variant?: TypeVariant;
  muted?: boolean;
  colour?: string;
}

export function AppText({ variant = 'body', muted, colour, style, ...rest }: AppTextProps) {
  const theme = useTheme();
  return (
    <Text
      {...rest}
      style={[
        theme.type[variant],
        { color: colour ?? (muted ? theme.colours.textMuted : theme.colours.text) },
        style,
      ]}
    />
  );
}
