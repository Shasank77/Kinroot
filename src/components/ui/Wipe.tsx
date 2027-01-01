import type { ReactNode } from 'react';
import { Animated, type ViewStyle } from 'react-native';

interface WipeProps {
  /** From 0, hidden, to 1, all shown. */
  shown: Animated.Value;
  width: number;
  style?: ViewStyle;
  children: ReactNode;
}

/** Uncovers what is in it from left to right, as if drawn by hand. Only moves things sideways, so phones can run it smoothly while the page updates. */
export function Wipe({ shown, width, style, children }: WipeProps) {
  const slide = (from: number) => ({ transform: [{ translateX: shown.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] });
  return (
    <Animated.View style={[style, { width, overflow: 'hidden' }, slide(-width)]}>
      <Animated.View style={slide(width)}>{children}</Animated.View>
    </Animated.View>
  );
}
