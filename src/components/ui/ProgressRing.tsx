import type { ReactNode } from 'react';
import { View, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { ICONS } from './icons';
import { SymbolView } from './SymbolView';

interface ProgressRingProps {
  /** What it measures, for screen readers. */
  label: string;
  done: number;
  total: number;
  size?: number;
  /** In the middle, in place of "2/5". */
  text?: string;
  colour?: string;
  /** The part still to do. */
  track?: string;
  textColour?: string;
}

/** A small ring that fills as things get done, with the figure in the middle. */
export function ProgressRing({ label, done, total, size = 52, text, colour, track, textColour }: ProgressRingProps) {
  const theme = useTheme();
  const part = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0;
  const line = Math.max(5, Math.round(size / 10));
  const mark = colour ?? theme.colours.primary;
  const turn = part * 360;
  // Half a circle in colour, turned behind each half of the ring as far as it is done.
  const arc = (degrees: number, half: 'left' | 'right'): ReactNode => (
    <View style={{ position: 'absolute', top: 0, [half]: 0, width: size / 2, height: size, overflow: 'hidden' } as ViewStyle}>
      <View
        style={{
          position: 'absolute',
          top: 0,
          [half]: 0,
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: line,
          borderTopColor: mark,
          borderRightColor: mark,
          borderBottomColor: 'transparent',
          borderLeftColor: 'transparent',
          transform: [{ rotate: `${degrees - 135}deg` }],
        }}
      />
    </View>
  );
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(part * 100), text: text ?? `${done} of ${total}` }}
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: line, borderColor: track ?? theme.colours.border }} />
      {part > 0 ? arc(Math.min(180, turn), 'right') : null}
      {part > 0.5 ? arc(turn, 'left') : null}
      {/* Fits its ring, so it doesn't grow with large text. What it says is also written beside it. */}
      {!text && part === 1 ? (
        <SymbolView name={ICONS.check} tintColor={mark} size={Math.round(size * 0.45)} />
      ) : (
        <AppText variant="caption" allowFontScaling={false} colour={textColour}>
          {text ?? `${done}/${total}`}
        </AppText>
      )}
    </View>
  );
}
