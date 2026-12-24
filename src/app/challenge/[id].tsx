import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AddMinutesCard } from '@/components/challenges/AddMinutesCard';
import { ChallengeForm } from '@/components/challenges/ChallengeForm';
import { ChallengeProgress } from '@/components/challenges/ChallengeProgress';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { useChallenges, useDeleteChallenge, useDeleteChallengeMinutes, useSaveChallenge } from '@/data/challenges';
import { errorText, useMembers, useMyHousehold } from '@/data/hooks';
import { can } from '@/domain/access';
import { challengeToDraft } from '@/domain/challenges';
import { parseDate } from '@/domain/eventInput';
import { formatDayLabel } from '@/domain/timeline';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { showNotice } from '@/lib/notice';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

export default function ChallengeScreen() {
  const theme = useTheme();
  const now = useNow();
  const { id } = useLocalSearchParams<{ id: string }>();
  const challenges = useChallenges();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data ?? [];
  const save = useSaveChallenge();
  const remove = useDeleteChallenge();
  const removeMinutes = useDeleteChallengeMinutes();
  const [changing, setChanging] = useState(false);
  const challenge = challenges.data?.find((c) => c.id === id);

  if (!challenge || !me) {
    return (
      <Screen>
        <AppText muted>{challenges.error ? errorText(challenges.error) : challenges.data ? 'This challenge has gone.' : 'Loading…'}</AppText>
      </Screen>
    );
  }

  const canEdit = can(me, 'schedules', 'edit');
  const rows = [...challenge.minutes].sort((a, b) => b.onDate.localeCompare(a.onDate));

  return (
    <Screen>
      <Stack.Screen options={{ title: challenge.title }} />
      <Card>
        <ChallengeProgress challenge={challenge} now={now} />
      </Card>
      <AddMinutesCard challenge={challenge} now={now} />
      {rows.length ? (
        <Card>
          <AppText variant="subtitle">What was added</AppText>
          <AppText variant="caption" muted>
            If someone has both typed minutes and minutes from their phone on a day, the larger counts.
          </AppText>
          {rows.map((row) => {
            const name = members.find((m) => m.id === row.memberId)?.name ?? 'Someone';
            const when = formatDayLabel(parseDate(row.onDate)!, now);
            return (
              <View key={row.id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
                <View style={{ flex: 1 }}>
                  <AppText>
                    {name}, {row.minutes} min
                  </AppText>
                  <AppText variant="caption" muted>
                    {when}
                    {row.source === 'auto' ? ' · added by their phone' : ''}
                  </AppText>
                </View>
                {canEdit || row.memberId === me.id ? (
                  <Button
                    label="Remove"
                    accessibilityLabel={`Remove ${name}’s ${row.minutes} minutes, ${when}`}
                    variant="secondary"
                    disabled={removeMinutes.isPending}
                    onPress={() => removeMinutes.mutate(row.id)}
                  />
                ) : null}
              </View>
            );
          })}
          {removeMinutes.error ? <ErrorText variant="body">{errorText(removeMinutes.error)}</ErrorText> : null}
        </Card>
      ) : null}
      {canEdit && changing ? (
        <ChallengeForm
          initial={challengeToDraft(challenge)}
          submitLabel="Save"
          busy={save.isPending}
          serverError={errorText(save.error)}
          onSubmit={(input) =>
            save.mutate(
              { id: challenge.id, input },
              {
                onSuccess: () => {
                  setChanging(false);
                  showNotice('Challenge saved');
                },
              },
            )
          }
        />
      ) : null}
      {canEdit ? (
        <Card>
          {remove.error ? <ErrorText variant="body">{errorText(remove.error)}</ErrorText> : null}
          {changing ? null : <Button label="Change challenge" variant="secondary" onPress={() => setChanging(true)} />}
          <Button
            label="Delete challenge"
            variant="danger"
            loading={remove.isPending}
            onPress={async () => {
              if (await confirm(`Delete ${challenge.title}?`, 'Everyone’s minutes in it are deleted too.', 'Delete')) {
                remove.mutate(challenge.id, { onSuccess: () => finishForm(`${challenge.title} deleted`) });
              }
            }}
          />
        </Card>
      ) : null}
    </Screen>
  );
}
