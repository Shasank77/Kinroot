import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Platform, type ViewStyle } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';

/** Fades and slides in what a tap has just opened. Shows at once for people who ask for less movement. */
export function Reveal({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const reduced = useReducedMotion();
  const [shown] = useState(() => new Animated.Value(reduced ? 1 : 0));
  useEffect(() => {
    if (reduced) {
      shown.setValue(1);
      return;
    }
    const motion = Animated.timing(shown, { toValue: 1, duration: 180, useNativeDriver: Platform.OS !== 'web' });
    motion.start();
    return () => motion.stop();
  }, [reduced, shown]);
  return (
    <Animated.View style={[style, { opacity: shown, transform: [{ translateY: shown.interpolate({ inputRange: [0, 1], outputRange: [-6, 0] }) }] }]}>
      {children}
    </Animated.View>
  );
}
