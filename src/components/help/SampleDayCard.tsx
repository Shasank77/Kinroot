import { View } from 'react-native';

import { AppText, Card, CardTitle } from '@/components/ui';
import { SAMPLE_DAY_BASIS, sampleTakeHome } from '@/domain/sampleDay';
import { useTheme } from '@/theme';
import { palette } from '@/theme/tokens';

/** One day with a shift, its pay and the school run, to show what Kinroot is for. */
export function SampleDayCard() {
  const theme = useTheme();
  const rows = [
    { time: '7:00 am', title: 'Your shift at the hospital', detail: 'Until 3:00 pm', pay: `About $${sampleTakeHome()} after tax`, colour: palette.violet500 },
    { time: '3:20 pm', title: 'Pick up Mia from school', detail: 'You’re finished in time', colour: palette.amber500 },
    { time: '5:00 pm', title: 'Leo’s swimming', detail: 'Sam is taking him', colour: palette.sky500 },
  ];
  return (
    <Card style={{ gap: theme.spacing.md }}>
      <CardTitle>A day in Kinroot</CardTitle>
      {rows.map((row) => (
        <View key={row.time} style={{ flexDirection: 'row', gap: theme.spacing.md }}>
          <AppText variant="caption" muted style={{ width: 56, lineHeight: 22 }}>
            {row.time}
          </AppText>
          <View style={{ width: 4, borderRadius: 2, backgroundColor: row.colour }} />
          <View style={{ flex: 1 }}>
            <AppText>{row.title}</AppText>
            <AppText variant="caption" muted>
              {row.detail}
            </AppText>
            {row.pay ? (
              <AppText variant="subtitle" colour={theme.colours.primary}>
                {row.pay}
              </AppText>
            ) : null}
          </View>
        </View>
      ))}
      <AppText variant="caption" muted>
        {SAMPLE_DAY_BASIS}
      </AppText>
    </Card>
  );
}
