import { View } from 'react-native';

import { AppText } from '@/components/ui';
import type { RosterDay } from '@/domain/rosters';
import { useTheme, type Theme } from '@/theme';

const KEY: [RosterDay, string][] = [
  ['D', 'Day'],
  ['A', 'Afternoon'],
  ['N', 'Night'],
  ['O', 'Off'],
];

function fill(theme: Theme, day: RosterDay): string {
  return { D: theme.colours.accent, A: theme.scheme === 'dark' ? '#38BDF8' : '#0EA5E9', N: theme.scheme === 'dark' ? '#818CF8' : '#4338CA', O: 'transparent' }[day];
}

function Square({ day }: { day: RosterDay }) {
  const theme = useTheme();
  return <View style={{ width: 11, height: 11, borderRadius: 3, backgroundColor: fill(theme, day), borderWidth: day === 'O' ? 1 : 0, borderColor: theme.colours.outline }} />;
}

/** A pattern as small squares, a week to a row. The words beside it say the same, so it isn't read out. */
export function PatternPicture({ cycle }: { cycle: string }) {
  const days = [...cycle] as RosterDay[];
  const rows = Array.from({ length: Math.ceil(days.length / 7) }, (_, i) => days.slice(i * 7, i * 7 + 7));
  return (
    <View aria-hidden style={{ gap: 3 }}>
      {rows.map((row, i) => (
        <View key={i} style={{ flexDirection: 'row', gap: 3 }}>
          {row.map((day, j) => (
            <Square key={j} day={day} />
          ))}
        </View>
      ))}
    </View>
  );
}

/** What the colours of the squares mean. */
export function PatternKey() {
  const theme = useTheme();
  return (
    <View aria-hidden style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: theme.spacing.md, rowGap: theme.spacing.xs }}>
      {KEY.map(([day, label]) => (
        <View key={day} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
          <Square day={day} />
          <AppText variant="caption" muted>
            {label}
          </AppText>
        </View>
      ))}
    </View>
  );
}
