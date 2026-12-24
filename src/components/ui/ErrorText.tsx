import { useEffect, useRef, type ComponentRef } from 'react';
import { View } from 'react-native';

import { announce } from '@/lib/announce';
import { useErrorSpot } from '@/lib/revealError';
import { useTheme } from '@/theme';

import { AppText, type AppTextProps } from './AppText';

interface ErrorTextProps extends Omit<AppTextProps, 'children' | 'colour' | 'muted'> {
  children: string | undefined;
}

/** An error message, read aloud by screen readers when it appears. */
export function ErrorText({ children, variant = 'caption', ...rest }: ErrorTextProps) {
  const theme = useTheme();
  const frame = useRef<ComponentRef<typeof View>>(null);
  useErrorSpot(frame, !!children);
  useEffect(() => {
    if (children) announce(children);
  }, [children]);
  return (
    <View ref={frame}>
      <AppText {...rest} role="alert" variant={variant} colour={theme.colours.danger}>
        {children}
      </AppText>
    </View>
  );
}
