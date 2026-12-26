import { useEffect, useMemo, useRef } from 'react';
import { PanResponder, Platform, type GestureResponderHandlers } from 'react-native';

/** Far enough sideways to be meant, and clearly more sideways than up or down. */
const FAR_ENOUGH = 60;
/** A swipe from the very edge is the phone's own way of going back. */
const EDGE = 24;

/** Swiping left or right with a finger. Spread the result on a View. A mouse selects text instead. */
export function useSwipe(onSwipe: (to: 'earlier' | 'later') => void): GestureResponderHandlers {
  const latest = useRef(onSwipe);
  useEffect(() => {
    latest.current = onSwipe;
  });
  return useMemo(() => {
    const end = (dx: number) => latest.current(dx > 0 ? 'earlier' : 'later');
    // eslint-disable-next-line react-hooks/refs -- the ref is read when a swipe ends, not while drawing
    return PanResponder.create({
      // Before what is under the finger, so a swipe that starts on a plan doesn't open it.
      onMoveShouldSetPanResponderCapture: (event, { dx, dy, moveX }) =>
        // x0 is only known once the swipe has been taken.
        !isMouse(event.nativeEvent) && moveX - dx > EDGE && Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 2,
      onPanResponderTerminationRequest: () => false,
      onPanResponderRelease: (_, { dx, dy }) => {
        if (Math.abs(dx) >= FAR_ENOUGH && Math.abs(dx) > Math.abs(dy) * 1.5) end(dx);
      },
    }).panHandlers;
  }, []);
}

function isMouse(event: object): boolean {
  return Platform.OS === 'web' && 'type' in event && String(event.type).startsWith('mouse');
}
