import { router, Stack, useLocalSearchParams } from 'expo-router';

import { MemberForm } from '@/components/members/MemberForm';
import { AppText, Button, Card, ChoiceChips, Screen } from '@/components/ui';
import {
  errorText,
  useMembers,
  useMyHousehold,
  useRemoveMember,
  useSetMemberAccess,
  useTransferPrimary,
  useUpdateMember,
} from '@/data/hooks';
import { ACCESS_LEVELS, ACCESS_ORDER, canManage, isPrimaryHolder, type MemberAccess } from '@/domain/access';
import { confirm } from '@/lib/confirm';
import { useTheme } from '@/theme';

export default function EditMemberScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const household = mine?.household;
  const members = useMembers();
  const update = useUpdateMember();
  const remove = useRemoveMember();
  const setAccess = useSetMemberAccess();
  const transfer = useTransferPrimary();
  const member = members.data?.find((m) => m.id === id);

  if (!member) {
    return (
      <Screen>
        <AppText muted>{members.isLoading ? 'Loading…' : 'This person is no longer in the household.'}</AppText>
      </Screen>
    );
  }

  const isMe = me?.id === member.id;
  const iAmPrimary = isPrimaryHolder(household, me);
  const theyArePrimary = isPrimaryHolder(household, member);
  const canEdit = canManage(me) || isMe;
  const canRemove = canManage(me) && !isMe && !theyArePrimary;
  // The primary account holder sets what each person with a sign-in can see and do.
  const canSetAccess = iAmPrimary && !!member.userId && !theyArePrimary;

  return (
    <Screen>
      <Stack.Screen options={{ title: member.name }} />
      {canEdit ? (
        <MemberForm
          initial={{ name: member.name, kind: member.kind, colour: member.colour, birthday: member.birthday ?? '' }}
          kinds={member.kind === 'adult' ? ['adult'] : member.userId ? ['teen'] : ['kid', 'teen', 'pet', 'other']}
          submitLabel="Save"
          busy={update.isPending}
          serverError={errorText(update.error)}
          onSubmit={(draft) =>
            update.mutate(
              {
                id: member.id,
                patch: { name: draft.name, kind: draft.kind, colour: draft.colour, birthday: draft.birthday || null },
              },
              { onSuccess: () => router.back() },
            )
          }
        />
      ) : (
        <Card>
          <AppText>Only people with full access can change other people’s details.</AppText>
        </Card>
      )}
      {theyArePrimary ? (
        <Card>
          <AppText variant="subtitle">Primary account holder</AppText>
          <AppText muted>Sets what everyone in the household can see and do.</AppText>
        </Card>
      ) : null}
      {canSetAccess ? (
        <Card style={{ gap: theme.spacing.sm }}>
          <ChoiceChips<MemberAccess>
            label={`What ${member.name} can see and do`}
            value={member.access}
            onChange={(access) => setAccess.mutate({ memberId: member.id, access })}
            options={ACCESS_ORDER.map((level) => ({ value: level, label: ACCESS_LEVELS[level].label }))}
          />
          <AppText variant="caption" muted>
            {ACCESS_LEVELS[member.access].description}
          </AppText>
          {setAccess.error ? (
            <AppText variant="caption" colour={theme.colours.danger}>
              {errorText(setAccess.error)}
            </AppText>
          ) : null}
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
      {member.kind === 'teen' && !member.userId && canManage(me) ? (
        <Button
          label={`Give ${member.name} their own login`}
          variant="secondary"
          onPress={() => router.push({ pathname: '/invite', params: { kind: 'teen', memberId: member.id } })}
        />
      ) : null}
      {canRemove ? (
        <Card style={{ gap: theme.spacing.sm }}>
          <AppText muted>Removing someone hides them and their schedules from the household.</AppText>
          {remove.error ? (
            <AppText variant="caption" colour={theme.colours.danger}>
              {errorText(remove.error)}
            </AppText>
          ) : null}
          <Button
            label={`Remove ${member.name}`}
            variant="danger"
            loading={remove.isPending}
            onPress={async () => {
              const ok = await confirm(`Remove ${member.name}?`, 'They will no longer show in the household.', 'Remove');
              if (ok) remove.mutate(member.id, { onSuccess: () => router.back() });
            }}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
