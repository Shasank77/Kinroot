import { createContext, use, useEffect, useRef, type ReactNode } from 'react';

/** Puts something at the foot of the Screen it's in. Set by Screen. */
export const FooterContext = createContext<((footer: ReactNode) => void) | null>(null);

/** Keeps its children, such as a Save button, at the foot of the page while the form above scrolls. */
export function StickyFooter({ children }: { children: ReactNode }) {
  const setFooter = use(FooterContext);
  const latest = useRef(setFooter);
  useEffect(() => {
    latest.current = setFooter;
    setFooter?.(children);
  }, [setFooter, children]);
  useEffect(() => () => latest.current?.(null), []);
  return setFooter ? null : children;
}
