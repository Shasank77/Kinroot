import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, View } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';
import { textOn, useTheme } from '@/theme';

import { ICONS } from './icons';
import { SymbolView } from './SymbolView';
import { Wipe } from './Wipe';

const SIZE = 24;
const TICK = 18;

/** The tick box drawn on checklist rows; the row itself handles the press. Round on the shopping list and the day's plans, there in the plan's colour. */
export function CheckBox({ on, round, colour }: { on: boolean; round?: boolean; colour?: string }) {
  const theme = useTheme();
  const fill = colour ?? theme.colours.primaryFill;
  const reduced = useReducedMotion();
  const [size] = useState(() => new Animated.Value(1));
  /** The tick being drawn and the ring that spreads from the box, from 0 to 1. */
  const [tick] = useState(() => new Animated.Value(1));
  const was = useRef(on);
  useEffect(() => {
    const ticked = on && !was.current;
    was.current = on;
    if (!ticked || reduced) return;
    const useNativeDriver = Platform.OS !== 'web';
    size.setValue(0.7);
    tick.setValue(0);
    const pop = Animated.parallel([
      Animated.spring(size, { toValue: 1, friction: 4, tension: 160, useNativeDriver }),
      Animated.timing(tick, { toValue: 1, duration: 450, easing: Easing.out(Easing.quad), useNativeDriver }),
    ]);
    pop.start();
    return () => {
      pop.stop();
      size.setValue(1);
      tick.setValue(1);
    };
  }, [on, reduced, size, tick]);
  const radius = round ? SIZE / 2 : 6;
  return (
    <View style={{ width: SIZE, height: SIZE }}>
      <Animated.View
        pointerEvents="none"
        style={{
          position: 'absolute',
          width: SIZE,
          height: SIZE,
          borderRadius: radius,
          borderWidth: 2,
          borderColor: fill,
          opacity: tick.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
          transform: [{ scale: tick.interpolate({ inputRange: [0, 1], outputRange: [1, 1.8] }) }],
        }}
      />
      <Animated.View
        style={{
          width: SIZE,
          height: SIZE,
          borderRadius: radius,
          borderWidth: 2,
          borderColor: on ? fill : theme.colours.outline,
          backgroundColor: on ? fill : theme.colours.surface,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ scale: size }],
        }}>
        {on ? (
          <Wipe shown={tick} width={TICK}>
            <SymbolView name={ICONS.check} tintColor={colour ? textOn(colour) : theme.colours.primaryText} size={TICK} />
          </Wipe>
        ) : null}
      </Animated.View>
    </View>
  );
}
