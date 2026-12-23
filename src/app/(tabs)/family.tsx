import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Avatar, Button, Card, Screen } from '@/components/ui';
import { useMembers, useMyHousehold } from '@/data/hooks';
import { MEMBER_KINDS } from '@/domain/members';
import { useTheme } from '@/theme';

const kindLabel = new Map(MEMBER_KINDS.map((k) => [k.kind, k.label]));

export default function FamilyScreen() {
  const theme = useTheme();
  const mine = useMyHousehold().data;
  const members = useMembers();
  const isAdult = mine?.me.kind === 'adult';

  return (
    <Screen title="Family" subtitle={mine ? mine.household.name : 'Schedules, routines, events and shopping'}>
      <Card>
        <AppText variant="subtitle">Household</AppText>
        {members.isLoading ? <AppText muted>Loading…</AppText> : null}
        {members.data?.map((member) => (
          <Pressable
            key={member.id}
            accessibilityRole="button"
            accessibilityHint="Opens their details"
            onPress={() => router.push({ pathname: '/member/[id]', params: { id: member.id } })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48 }}>
            <Avatar name={member.name} colour={member.colour} />
            <View style={{ flex: 1 }}>
              <AppText>
                {member.name}
                {member.id === mine?.me.id ? ' (you)' : ''}
              </AppText>
              <AppText variant="caption" muted>
                {kindLabel.get(member.kind)}
                {member.kind === 'teen' && member.userId ? ' · has a login' : ''}
              </AppText>
            </View>
          </Pressable>
        ))}
        {isAdult ? (
          <View style={{ gap: theme.spacing.sm, marginTop: theme.spacing.sm }}>
            <Button label="Add someone you look after" onPress={() => router.push('/member/new')} />
            <Button label="Invite an adult or teen" variant="secondary" onPress={() => router.push('/invite')} />
          </View>
        ) : null}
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
