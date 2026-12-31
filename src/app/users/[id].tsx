import { router, Stack, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { LevelBadge } from '@/components/account/LevelBadge';
import { MissingItem } from '@/components/MissingItem';
import { AppText, Button, Card, CardTitle, ChoiceChips, Disclosure, ErrorText, ICONS, Screen, SymbolView } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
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
  type PermissionLevel,
} from '@/domain/access';
import { confirm } from '@/lib/confirm';
import { useTheme } from '@/theme';

/** What one person can see and do. The primary account holder changes it; others read it. */
export default function UserPermissionsScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mine = useMyHousehold().data;
  const members = useMembers();
  const save = useSetMemberPermissions();
  const transfer = useTransferPrimary();
  const member = members.data?.find((m) => m.id === id);

  if (!member) {
    return <MissingItem needs={[members]} gone="This person is no longer in the household." />;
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
          <CardTitle>{theyArePrimary ? 'Primary account holder' : 'No sign-in'}</CardTitle>
          <AppText muted>
            {theyArePrimary
              ? `${isMe ? 'You can' : `${member.name} can`} see and edit everything shared, and set what everyone else can see and do.`
              : `${member.name} doesn’t sign in, so there is nothing to set.`}
          </AppText>
        </Card>
      </Screen>
    );
  }

  const areas = PERMISSION_AREAS.map((info) => (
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
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.md }}>
        <AppText variant="subtitle" style={{ flex: 1 }}>
          {info.label}
        </AppText>
        <LevelBadge level={permissions[info.area]} />
      </View>
    )}
    <AppText variant="caption" muted>
      {info.levels[permissions[info.area]]}
    </AppText>
  </View>
));

  return (
    <Screen>
      <Stack.Screen options={{ title: member.name }} />
      <Card style={{ gap: theme.spacing.sm }}>
        <CardTitle>{title}</CardTitle>
        {canChange ? (
          <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ gap: theme.spacing.sm }}>
            {ACCESS_ORDER.map((access) => {
              const selected = access === preset;
              return (
                <Pressable
                  key={access}
                  accessibilityRole="radio"
                  aria-checked={selected}
                  accessibilityLabel={`${ACCESS_LEVELS[access].label}. ${ACCESS_LEVELS[access].description}`}
                  onPress={() => (selected ? undefined : save.mutate({ memberId: member.id, permissions: ACCESS_PRESETS[access] }))}
                  style={{
                    padding: theme.spacing.md,
                    borderRadius: theme.radii.md,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? theme.colours.primary : theme.colours.outline,
                    backgroundColor: selected ? theme.colours.primarySoft : theme.colours.surface,
                  }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
                    <AppText variant="subtitle" colour={selected ? theme.colours.primary : undefined}>
                      {ACCESS_LEVELS[access].label}
                    </AppText>
                    {selected ? <SymbolView name={ICONS.check} tintColor={theme.colours.primary} size={20} /> : null}
                  </View>
                  <AppText variant="caption" colour={selected ? theme.colours.text : theme.colours.textMuted}>
                    {ACCESS_LEVELS[access].description}
                  </AppText>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        {canChange && preset ? null : (
          <AppText variant="caption" muted>
            {preset ? ACCESS_LEVELS[preset].description : canChange ? 'Now a mix of its own, set area by area below.' : 'A mix set area by area.'}
            {canChange ? '' : ' Only the primary account holder can change this.'}
          </AppText>
        )}
        {save.error ? (
          <ErrorText>
            {errorText(save.error)}
          </ErrorText>
        ) : null}
      </Card>

      <Card style={{ gap: theme.spacing.lg }}>
        {canChange ? (
          <Disclosure label="Customise" summary="Choose area by area, such as calendar or tasks" startsOpen={!preset}>
            <View style={{ gap: theme.spacing.lg }}>{areas}</View>
          </Disclosure>
        ) : (
          areas
        )}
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
            <ErrorText>
              {errorText(transfer.error)}
            </ErrorText>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
