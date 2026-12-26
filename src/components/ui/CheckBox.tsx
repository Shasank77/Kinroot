import { useEffect, useRef, useState } from 'react';
import { Animated, Platform } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';
import { useTheme } from '@/theme';

import { AppText } from './AppText';

/** The tick box drawn on checklist rows; the row itself handles the press. Round on the shopping list. */
export function CheckBox({ on, round }: { on: boolean; round?: boolean }) {
  const theme = useTheme();
  const reduced = useReducedMotion();
  const [size] = useState(() => new Animated.Value(1));
  const was = useRef(on);
  useEffect(() => {
    const ticked = on && !was.current;
    was.current = on;
    if (!ticked || reduced) return;
    size.setValue(0.7);
    const pop = Animated.spring(size, { toValue: 1, friction: 4, tension: 160, useNativeDriver: Platform.OS !== 'web' });
    pop.start();
    return () => {
      pop.stop();
      size.setValue(1);
    };
  }, [on, reduced, size]);
  return (
    <Animated.View
      style={{
        width: 24,
        height: 24,
        borderRadius: round ? 12 : 6,
        borderWidth: 2,
        borderColor: on ? theme.colours.primaryFill : theme.colours.outline,
        backgroundColor: on ? theme.colours.primaryFill : theme.colours.surface,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: size }],
      }}>
      {on ? <AppText colour={theme.colours.primaryText} style={{ lineHeight: 18 }}>✓</AppText> : null}
    </Animated.View>
  );
}
