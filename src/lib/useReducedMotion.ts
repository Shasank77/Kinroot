import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** True until we know better, so nothing moves for someone who asked their device for less movement. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(known ?? true);
  useEffect(() => {
    let gone = false;
    const update = (next: boolean) => {
      known = next;
      if (!gone) setReduced(next);
    };
    AccessibilityInfo.isReduceMotionEnabled().then(update).catch(() => undefined);
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    return () => {
      gone = true;
      subscription?.remove();
    };
  }, []);
  return reduced;
}

/** Remembered, so what opens later moves from its first moment. */
let known: boolean | undefined;
