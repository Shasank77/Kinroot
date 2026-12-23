import { View } from 'react-native';

import { AppText, Avatar, Card, Screen } from '@/components/ui';
import { MEMBER_KINDS } from '@/domain/members';
import { sampleMembers } from '@/domain/sample';
import { useTheme } from '@/theme';

const kindLabel = new Map(MEMBER_KINDS.map((k) => [k.kind, k.label]));

export default function FamilyScreen() {
  const theme = useTheme();
  return (
    <Screen title="Family" subtitle="Schedules, routines, events and shopping">
      <Card>
        <AppText variant="subtitle">Household</AppText>
        {sampleMembers.map((member) => (
          <View key={member.id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
            <Avatar name={member.name} colour={member.colour} />
            <View>
              <AppText>{member.name}</AppText>
              <AppText variant="caption" muted>
                {kindLabel.get(member.kind)}
              </AppText>
            </View>
          </View>
        ))}
      </Card>
      <Card>
        <AppText variant="subtitle">Shopping list</AppText>
        <AppText muted>Milk, bread, dog food and 4 more items.</AppText>
      </Card>
      <Card>
        <AppText variant="subtitle">Coming up</AppText>
        <AppText muted>Mia’s birthday on Saturday.</AppText>
      </Card>
    </Screen>
  );
}
