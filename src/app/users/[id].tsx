import { Redirect, router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { AppText, Button, Card, ChoiceChips, Screen } from '@/components/ui';
import { errorText, useMembers, useMyHousehold, useSetMemberPermissions, useTransferPrimary } from '@/data/hooks';
import {
  ACCESS_LEVELS,
  ACCESS_ORDER,
  ACCESS_PRESETS,
  isPrimaryHolder,
  LEVEL_LABELS,
  levelsFor,
  matchingAccess,
  PERMISSION_AREAS,
  type MemberAccess,
  type PermissionLevel,
} from '@/domain/access';
import { useAuth } from '@/lib/auth';
import { confirm } from '@/lib/confirm';
import { useTheme } from '@/theme';

/** What one person can see and do. The primary account holder changes it; others read it. */
export default function UserPermissionsScreen() {
  const theme = useTheme();
  const { ready, session, sampleMode } = useAuth();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mine = useMyHousehold().data;
  const members = useMembers();
  const save = useSetMemberPermissions();
  const transfer = useTransferPrimary();
  const member = members.data?.find((m) => m.id === id);

  if (ready && !session && !sampleMode) return <Redirect href="/" />;

  if (!member) {
    return (
      <Screen>
        <Stack.Screen options={{ title: 'Permissions' }} />
        <AppText muted>{members.isLoading || !mine ? 'Loading…' : 'This person is no longer in the household.'}</AppText>
      </Screen>
    );
  }

  const isMe = member.id === mine?.me.id;
  const theyArePrimary = isPrimaryHolder(mine?.household, member);
  const canChange = isPrimaryHolder(mine?.household, mine?.me) && !!member.userId && !theyArePrimary;
  const { permissions } = member;
  const preset = matchingAccess(permissions);
  const title = isMe ? 'What you can see and do' : `What ${member.name} can see and do`;

  if (theyArePrimary || !member.userId) {
    return (
      <Screen>
        <Stack.Screen options={{ title: member.name }} />
        <Card>
          <AppText variant="subtitle">{theyArePrimary ? 'Primary account holder' : 'No sign-in'}</AppText>
          <AppText muted>
            {theyArePrimary
              ? `${isMe ? 'You can' : `${member.name} can`} see and edit everything shared, and set what everyone else can see and do.`
              : `${member.name} doesn’t sign in, so there is nothing to set.`}
          </AppText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: member.name }} />
      <Card style={{ gap: theme.spacing.sm }}>
        <AppText variant="subtitle">{title}</AppText>
        {canChange ? (
          <ChoiceChips<MemberAccess>
            label="Start from"
            value={preset}
            onChange={(access) => save.mutate({ memberId: member.id, permissions: ACCESS_PRESETS[access] })}
            options={ACCESS_ORDER.map((access) => ({ value: access, label: ACCESS_LEVELS[access].label }))}
          />
        ) : null}
        <AppText variant="caption" muted>
          {preset ? ACCESS_LEVELS[preset].description : 'Custom: set area by area below.'}
          {canChange ? '' : ' Only the primary account holder can change this.'}
        </AppText>
        {save.error ? (
          <AppText variant="caption" colour={theme.colours.danger}>
            {errorText(save.error)}
          </AppText>
        ) : null}
      </Card>

      <Card style={{ gap: theme.spacing.lg }}>
        {PERMISSION_AREAS.map((info) => (
          <View key={info.area} style={{ gap: theme.spacing.xs }}>
            {canChange ? (
              <ChoiceChips<PermissionLevel>
                label={info.label}
                value={permissions[info.area]}
                onChange={(level) =>
                  save.mutate({ memberId: member.id, permissions: { ...permissions, [info.area]: level } })
                }
                options={levelsFor(info).map((level) => ({ value: level, label: LEVEL_LABELS[level] }))}
              />
            ) : (
              <AppText>
                {info.label}: {LEVEL_LABELS[permissions[info.area]]}
              </AppText>
            )}
            <AppText variant="caption" muted>
              {info.levels[permissions[info.area]]}
            </AppText>
          </View>
        ))}
        <AppText variant="caption" muted>
          Everyone can always see and edit their own details. Jobs, pay and work logs are private to each person.
        </AppText>
      </Card>

      {canChange ? (
        <Card style={{ gap: theme.spacing.sm }}>
          <Button
            label={`Edit ${member.name}’s details or remove them`}
            variant="secondary"
            onPress={() => router.push({ pathname: '/member/[id]', params: { id: member.id } })}
          />
          {member.kind === 'adult' ? (
            <Button
              label={`Make ${member.name} the primary account holder`}
              variant="secondary"
              loading={transfer.isPending}
              onPress={async () => {
                const ok = await confirm(
                  `Make ${member.name} the primary account holder?`,
                  `${member.name} will set what everyone can see and do, and you’ll no longer be able to change access.`,
                  'Make primary',
                );
                if (ok) transfer.mutate(member.id);
              }}
            />
          ) : null}
          {transfer.error ? (
            <AppText variant="caption" colour={theme.colours.danger}>
              {errorText(transfer.error)}
            </AppText>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
