import { Redirect, router, Stack } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AppText, Avatar, Button, Card, Screen } from '@/components/ui';
import { errorText, useMembers, useMyHousehold } from '@/data/hooks';
import type { Member } from '@/data/types';
import { can, describePermissions, isPrimaryHolder } from '@/domain/access';
import { MEMBER_KINDS } from '@/domain/members';
import { useAuth } from '@/lib/auth';
import { useTheme } from '@/theme';

const kindLabel = new Map(MEMBER_KINDS.map((k) => [k.kind, k.label]));

/** Settings > Manage users: everyone in the household, and what those who sign in can see and do. */
export default function ManageUsersScreen() {
  const theme = useTheme();
  const { ready, session, sampleMode } = useAuth();
  const mine = useMyHousehold().data;
  const members = useMembers();

  if (ready && !session && !sampleMode) return <Redirect href="/" />;

  const primary = isPrimaryHolder(mine?.household, mine?.me);
  const managesPeople = primary || can(mine?.me, 'people', 'edit');
  const users = (members.data ?? []).filter((m) => m.userId);
  const others = (members.data ?? []).filter((m) => !m.userId);
  const openUser = (member: Member) => router.push({ pathname: '/users/[id]', params: { id: member.id } });
  const openDetails = (member: Member) => router.push({ pathname: '/member/[id]', params: { id: member.id } });

  const row = (member: Member, detail: string, hint: string, onPress: () => void) => (
    <Pressable
      key={member.id}
      accessibilityRole="button"
      accessibilityHint={hint}
      onPress={onPress}
      style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 56 }}>
      <Avatar name={member.name} colour={member.colour} />
      <View style={{ flex: 1 }}>
        <AppText>
          {member.name}
          {member.id === mine?.me.id ? ' (you)' : ''}
        </AppText>
        <AppText variant="caption" muted>
          {detail}
        </AppText>
      </View>
      <AppText muted>›</AppText>
    </Pressable>
  );

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Manage users' }} />
      {members.error ? <AppText colour={theme.colours.danger}>{errorText(members.error)}</AppText> : null}
      {members.isLoading ? <AppText muted>Loading…</AppText> : null}

      <Card>
        <AppText variant="subtitle">People who sign in</AppText>
        <AppText variant="caption" muted>
          {primary
            ? 'Tap someone to choose what they can view and edit.'
            : 'Only the primary account holder can change what people can see and do.'}
        </AppText>
        {users.map((member) =>
          row(
            member,
            isPrimaryHolder(mine?.household, member) ? 'Primary account holder' : describePermissions(member.permissions),
            'Opens what they can see and do',
            () => openUser(member),
          ),
        )}
        {managesPeople ? <Button label="Invite an adult or teen" onPress={() => router.push('/invite')} /> : null}
      </Card>

      {others.length > 0 || managesPeople ? (
        <Card>
          <AppText variant="subtitle">People without a sign-in</AppText>
          {others.map((member) =>
            row(member, kindLabel.get(member.kind) ?? '', 'Opens their details', () => openDetails(member)),
          )}
          {managesPeople ? (
            <Button label="Add someone you look after" variant="secondary" onPress={() => router.push('/member/new')} />
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
