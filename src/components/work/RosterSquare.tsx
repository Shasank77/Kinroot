import { View } from 'react-native';

import { AppText } from '@/components/ui';
import type { RosterDay } from '@/domain/rosters';
import { useTheme } from '@/theme';

interface RosterSquareProps {
  /** Null for a day before the roster starts. */
  day: RosterDay | null;
  /** The day of the pattern, or of the month. */
  number: number;
  /** What the shift is called, such as "Night". */
  label: string;
  /** Off for everyone who works. */
  shared?: boolean;
}

/** A day of a roster, coloured by its shift. The word is always there too, so colour is never the only sign. */
export function RosterSquare({ day, number, label, shared }: RosterSquareProps) {
  const theme = useTheme();
  const night = theme.scheme === 'dark' ? '#312E81' : '#E0E7FF';
  const fill = { D: theme.colours.accentSoft, A: theme.colours.primarySoft, N: night, O: 'transparent' };
  return (
    <View
      style={{
        minHeight: 46,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: theme.radii.sm,
        borderWidth: shared ? 2 : 1,
        borderColor: shared ? theme.colours.primary : day ? theme.colours.border : 'transparent',
        backgroundColor: day ? fill[day] : 'transparent',
      }}>
      <AppText variant="caption" muted={!day || day === 'O'}>
        {number}
      </AppText>
      <AppText variant="caption" muted={day === 'O'} numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>
        {label}
      </AppText>
    </View>
  );
}
