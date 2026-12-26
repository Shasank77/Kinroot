import { router, Stack, useLocalSearchParams } from 'expo-router';

import { MemberForm } from '@/components/members/MemberForm';
import { MissingItem } from '@/components/MissingItem';
import { AppText, Button, Card, CardTitle, ErrorText, Screen } from '@/components/ui';
import {
  errorText,
  useMembers,
  useMyHousehold,
  useRemoveMember,
  useUpdateMember,
} from '@/data/hooks';
import { can, isPrimaryHolder } from '@/domain/access';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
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
  const member = members.data?.find((m) => m.id === id);

  if (!member) {
    return <MissingItem needs={[members]} gone="This person is no longer in the household." />;
  }

  const isMe = me?.id === member.id;
  const iAmPrimary = isPrimaryHolder(household, me);
  const theyArePrimary = isPrimaryHolder(household, member);
  const canEdit = can(me, 'people', 'edit') || isMe;
  const canRemove = can(me, 'people', 'edit') && !isMe && !theyArePrimary;
  // The primary account holder sets what each person with a sign-in can see and do.
  const canSetAccess = iAmPrimary && !!member.userId && !theyArePrimary;

  return (
    <Screen>
      <Stack.Screen options={{ title: member.name }} />
      {canEdit ? (
        <MemberForm
          initial={{ name: member.name, kind: member.kind, colour: member.colour, emoji: member.emoji, birthday: member.birthday ?? '' }}
          kinds={member.kind === 'adult' ? ['adult'] : member.userId ? ['teen'] : ['kid', 'teen', 'pet', 'other']}
          submitLabel="Save"
          busy={update.isPending}
          serverError={errorText(update.error)}
          onSubmit={(draft) =>
            update.mutate(
              {
                id: member.id,
                patch: { name: draft.name, kind: draft.kind, colour: draft.colour, emoji: draft.emoji, birthday: draft.birthday || null },
              },
              { onSuccess: () => finishForm(`${draft.name} saved`) },
            )
          }
        />
      ) : (
        <Card>
          <AppText>You can see this person but not change their details. The primary account holder can change that in Manage users.</AppText>
        </Card>
      )}
      {theyArePrimary ? (
        <Card>
          <CardTitle>Primary account holder</CardTitle>
          <AppText muted>Sets what everyone in the household can see and do.</AppText>
        </Card>
      ) : null}
      {canSetAccess ? (
        <Button
          label={`What ${member.name} can see and do`}
          variant="secondary"
          onPress={() => router.push({ pathname: '/users/[id]', params: { id: member.id } })}
        />
      ) : null}
      {member.kind === 'teen' && !member.userId && can(me, 'people', 'edit') ? (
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
            <ErrorText>
              {errorText(remove.error)}
            </ErrorText>
          ) : null}
          <Button
            label={`Remove ${member.name}`}
            variant="danger"
            loading={remove.isPending}
            onPress={async () => {
              const ok = await confirm(`Remove ${member.name}?`, 'They will no longer show in the household. Tasks given only to them are deleted.', 'Remove');
              if (ok) remove.mutate(member.id, { onSuccess: () => finishForm(`${member.name} removed`) });
            }}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
