import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, View, type StyleProp, type ViewStyle } from 'react-native';

import { useReducedMotion } from '@/lib/useReducedMotion';

import { AppText, type AppTextProps } from './AppText';
import { Wipe } from './Wipe';

interface CrossOutTextProps extends Omit<AppTextProps, 'style' | 'muted' | 'onLayout'> {
  /** Finished, so crossed out and paler. */
  done: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The name of something to finish. The line through it is drawn from left to right when it's ticked, and is simply there for people who ask for less movement. */
export function CrossOutText({ done, style, ...text }: CrossOutTextProps) {
  const reduced = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [drawn, setDrawn] = useState(done);
  const [line] = useState(() => new Animated.Value(0));
  if (!done && drawn) setDrawn(false);
  const drawing = done && !drawn && !reduced && width > 0;
  useEffect(() => {
    if (!drawing) {
      line.setValue(0);
      return;
    }
    const draw = Animated.timing(line, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== 'web' });
    draw.start(({ finished }) => {
      if (finished) setDrawn(true);
    });
    return () => draw.stop();
  }, [drawing, line]);
  const crossed = { textDecorationLine: 'line-through' } as const;
  return (
    <View style={[{ alignItems: 'flex-start' }, style]}>
      <AppText {...text} muted={done} style={done && !drawing ? crossed : undefined} onLayout={(e) => setWidth(e.nativeEvent.layout.width)} />
      {drawing ? (
        // The same words with the line through them, uncovered over the ones above. A pixel wider, as widths are rounded.
        <View aria-hidden importantForAccessibility="no-hide-descendants" pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0 }}>
          <Wipe shown={line} width={width + 1}>
            <AppText {...text} muted style={crossed} />
          </Wipe>
        </View>
      ) : null}
    </View>
  );
}
