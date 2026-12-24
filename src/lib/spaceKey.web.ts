import { useEffect } from 'react';

const CHOICES = '[role="radio"], [role="checkbox"]';

/** Lets the Space key choose options and tick boxes. react-native-web only listens for Enter on them. */
export function useSpaceKey() {
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key !== ' ' || !(event.target instanceof HTMLElement) || !event.target.matches(CHOICES)) return;
      event.preventDefault(); // Space would scroll the page.
      if (!event.repeat) event.target.click();
    };
    document.addEventListener('keydown', press);
    return () => document.removeEventListener('keydown', press);
  }, []);
}
