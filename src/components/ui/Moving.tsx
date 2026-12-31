import { useIsFocused } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, type ViewStyle } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';

/** How something moves while it's happening: along, like a car; up and down, like a ball; side to side, like a bag; or paler and back, like a light. */
export type Motion = 'go' | 'hop' | 'sway' | 'glow';

/** One round: it moves in the first part, then rests. */
const ROUND_MS = 2800;
const TIMES = [0, 0.1, 0.2, 0.3, 0.4, 1];

const STEPS = {
  go: { translateX: [0, -2, 3, -1, 0, 0] },
  hop: { translateY: [0, -4, 0, -2, 0, 0] },
  sway: { rotate: ['0deg', '-10deg', '10deg', '-5deg', '0deg', '0deg'] },
  glow: { opacity: [1, 0.6, 0.3, 0.6, 1, 1] },
};

/** Browsers run the movement themselves, without waking the app for every frame. */
const web = (steps: Record<string, (string | number)[]>) => {
  const [[name, values]] = Object.entries(steps);
  const at = (value: string | number) => (name === 'opacity' ? { opacity: value } : { transform: `${name}(${typeof value === 'number' ? `${value}px` : value})` });
  return {
    animationKeyframes: Object.fromEntries(TIMES.map((time, i) => [`${time * 100}%`, at(values[i])])),
    animationDuration: `${ROUND_MS}ms`,
    animationIterationCount: 'infinite',
    animationTimingFunction: 'ease-in-out',
  } as unknown as ViewStyle;
};
const WEB = Platform.OS === 'web' ? StyleSheet.create({ go: web(STEPS.go), hop: web(STEPS.hop), sway: web(STEPS.sway), glow: web(STEPS.glow) }) : null;

interface MovingProps {
  /** Null while nothing is happening. */
  motion: Motion | null;
  style?: ViewStyle;
  children?: ReactNode;
}

/**
 * Moves what is in it gently while something is happening. It stands still when the page is out of sight and for people
 * who ask for less movement, so always say what is on in words too.
 */
export function Moving({ motion, style, children }: MovingProps) {
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const moves = !!motion && !reduced && focused;
  const [round] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!moves || WEB) return;
    const loop = Animated.loop(Animated.timing(round, { toValue: 1, duration: ROUND_MS, easing: Easing.linear, isInteraction: false, useNativeDriver: true }));
    loop.start();
    return () => {
      loop.stop();
      round.setValue(0);
    };
  }, [moves, round]);
  // An Animated.View would drop the browser's keyframes.
  if (WEB) return <View style={[style, moves ? WEB[motion] : null]}>{children}</View>;
  const along = (values: (string | number)[]) => round.interpolate({ inputRange: TIMES, outputRange: values as string[] });
  const styles = {
    go: { transform: [{ translateX: along(STEPS.go.translateX) }] },
    hop: { transform: [{ translateY: along(STEPS.hop.translateY) }] },
    sway: { transform: [{ rotate: along(STEPS.sway.rotate) }] },
    glow: { opacity: along(STEPS.glow.opacity) },
  };
  return <Animated.View style={[style, moves ? styles[motion] : null]}>{children}</Animated.View>;
}
