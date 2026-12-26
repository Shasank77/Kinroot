import { useIsFocused } from 'expo-router';
import { useEffect, type ReactNode } from 'react';
import { Platform } from 'react-native';

interface PageTitleProps {
  title?: string;
  children: ReactNode;
}

/** Names the browser tab after the page in it, so tabs and history can be told apart and screen readers say where you are. */
export function PageTitle({ title, children }: PageTitleProps) {
  const focused = useIsFocused();
  useEffect(() => {
    if (Platform.OS === 'web' && focused && title) document.title = `${title} · Kinroot`;
  }, [focused, title]);
  return children;
}
