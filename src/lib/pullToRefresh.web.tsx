import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { ActivityIndicator, View, type ScrollView } from 'react-native';

import { useTheme } from '@/theme';

import { SHOW_AT_LEAST_MS, type PullToRefresh } from './refreshing';

/** How far to pull before letting go refreshes. */
const FAR_ENOUGH = 70;
/** The circle follows at half the finger's speed, up to here. */
const LOWEST = 56;

/** Pulling the page down loads everything on it again. A web app on the Home Screen has no such gesture of its own. */
export function usePullToRefresh(scroll: RefObject<ComponentRef<typeof ScrollView> | null>, refresh: () => Promise<unknown>, enabled: boolean): PullToRefresh {
  const theme = useTheme();
  const [pulled, setPulled] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });

  useEffect(() => {
    const node = scroll.current?.getScrollableNode() as unknown as HTMLElement | undefined;
    if (!enabled || !node) return;
    let start: { x: number; y: number } | null = null;
    let distance = 0;
    let busy = false;
    let gone = false;
    const onStart = (event: TouchEvent) => {
      const touch = event.touches[0];
      start = !busy && event.touches.length === 1 && node.scrollTop <= 0 ? { x: touch.clientX, y: touch.clientY } : null;
      distance = 0;
    };
    const onMove = (event: TouchEvent) => {
      if (!start) return;
      const touch = event.touches[0];
      const down = touch.clientY - start.y;
      // Scrolling up the page, or swiping sideways, isn't pulling.
      if (node.scrollTop > 0 || (distance === 0 && Math.abs(touch.clientX - start.x) > Math.abs(down))) {
        start = null;
        distance = 0;
      } else {
        distance = Math.max(0, down);
      }
      setPulled(distance);
    };
    const onEnd = async () => {
      const far = !!start && distance >= FAR_ENOUGH;
      start = null;
      distance = 0;
      setPulled(0);
      if (!far) return;
      busy = true;
      setRefreshing(true);
      await Promise.allSettled([latest.current(), new Promise((resolve) => setTimeout(resolve, SHOW_AT_LEAST_MS))]);
      busy = false;
      if (!gone) setRefreshing(false);
    };
    const onCancel = () => {
      start = null;
      distance = 0;
      setPulled(0);
    };
    const passive = { passive: true };
    node.addEventListener('touchstart', onStart, passive);
    node.addEventListener('touchmove', onMove, passive);
    node.addEventListener('touchend', onEnd, passive);
    node.addEventListener('touchcancel', onCancel, passive);
    return () => {
      gone = true;
      node.removeEventListener('touchstart', onStart);
      node.removeEventListener('touchmove', onMove);
      node.removeEventListener('touchend', onEnd);
      node.removeEventListener('touchcancel', onCancel);
    };
  }, [enabled, scroll]);

  if (!pulled && !refreshing) return {};
  return {
    indicator: (
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={refreshing ? 'Loading again' : 'Pull down to load again'}
        style={{
          pointerEvents: 'none',
          position: 'absolute',
          top: 0,
          alignSelf: 'center',
          width: 40,
          height: 40,
          borderRadius: 20,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: theme.colours.surface,
          boxShadow: '0 2px 8px rgba(2, 6, 23, 0.3)',
          opacity: refreshing ? 1 : Math.min(1, pulled / FAR_ENOUGH),
          transform: [{ translateY: refreshing ? LOWEST / 2 : Math.min(LOWEST, pulled / 2) }],
        }}>
        <ActivityIndicator animating={refreshing || pulled >= FAR_ENOUGH} hidesWhenStopped={false} color={theme.colours.primary} />
      </View>
    ),
  };
}
