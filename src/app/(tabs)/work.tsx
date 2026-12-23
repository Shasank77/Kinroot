import { View } from 'react-native';

import { AppText, Card, Screen, TierBadge } from '@/components/ui';
import { sampleWork } from '@/domain/sample';
import { useTheme } from '@/theme';

export default function WorkScreen() {
  const theme = useTheme();
  return (
    <Screen title="Work" subtitle="Jobs, clients, hours and income">
      <Card>
        <AppText variant="subtitle">Today’s work log</AppText>
        {sampleWork.map((entry) => (
          <View key={entry.job} style={{ gap: 2 }}>
            <AppText>{entry.job}</AppText>
            <AppText variant="caption" muted>
              {entry.kind} · {entry.time} · {entry.amount}
            </AppText>
          </View>
        ))}
      </Card>
      <Card>
        <AppText variant="subtitle">This pay period</AppText>
        <AppText variant="display" colour={theme.colours.primary}>
          26.5 h
        </AppText>
        <AppText muted>Across 2 jobs</AppText>
      </Card>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <AppText variant="subtitle">Income estimate</AppText>
          <TierBadge tier="plus" />
        </View>
        <AppText muted>Expected pay per job and per pay period.</AppText>
      </Card>
    </Screen>
  );
}
