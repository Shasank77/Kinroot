import { useEffect, useRef, useState } from 'react';
import { Animated, Platform } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';
import { textOn, useTheme } from '@/theme';

import { ICONS } from './icons';
import { SymbolView } from './SymbolView';

/** The tick box drawn on checklist rows; the row itself handles the press. Round on the shopping list and the day's plans, there in the plan's colour. */
export function CheckBox({ on, round, colour }: { on: boolean; round?: boolean; colour?: string }) {
  const theme = useTheme();
  const fill = colour ?? theme.colours.primaryFill;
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
        borderColor: on ? fill : theme.colours.outline,
        backgroundColor: on ? fill : theme.colours.surface,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ scale: size }],
      }}>
      {on ? <SymbolView name={ICONS.check} tintColor={colour ? textOn(colour) : theme.colours.primaryText} size={18} /> : null}
    </Animated.View>
  );
}
