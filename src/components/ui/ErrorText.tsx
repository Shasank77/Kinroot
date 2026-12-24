import { useEffect } from 'react';

import { announce } from '@/lib/announce';
import { useTheme } from '@/theme';

import { AppText, type AppTextProps } from './AppText';

interface ErrorTextProps extends Omit<AppTextProps, 'children' | 'colour' | 'muted'> {
  children: string | undefined;
}

/** An error message, read aloud by screen readers when it appears. */
export function ErrorText({ children, variant = 'caption', ...rest }: ErrorTextProps) {
  const theme = useTheme();
  useEffect(() => {
    if (children) announce(children);
  }, [children]);
  return (
    <AppText {...rest} role="alert" variant={variant} colour={theme.colours.danger}>
      {children}
    </AppText>
  );
}
