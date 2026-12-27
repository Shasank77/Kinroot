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
    if (Platform.OS !== 'web' || !focused || !title) return;
    // The home page's title already has the name in it.
    const name = title.includes('Kinroot') ? title : `${title} · Kinroot`;
    document.title = name;
    // Going back, Chrome can miss a title set this early, and only takes notice again when it changes.
    const again = setTimeout(() => {
      document.title = '';
      document.title = name;
    }, 500);
    return () => clearTimeout(again);
  }, [focused, title]);
  return children;
}
