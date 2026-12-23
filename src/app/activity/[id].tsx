import { router, Stack, useLocalSearchParams } from 'expo-router';
import { canManage } from '@/domain/access';

import { ActivityForm } from '@/components/family/ActivityForm';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { errorText, useActivities, useDeleteActivity, useMembers, useMyHousehold, useSaveActivity } from '@/data/hooks';
import { activityDraftToInput, activityToDraft } from '@/domain/activityInput';
import { describeRule, parseRule } from '@/domain/recurrence';
import { confirm } from '@/lib/confirm';
import { useTheme } from '@/theme';

export default function EditActivityScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data ?? [];
  const activities = useActivities();
  const save = useSaveActivity();
  const remove = useDeleteActivity();
  const activity = activities.data?.find((a) => a.id === id);

  if (!activity) {
    return (
      <Screen>
        <AppText muted>{activities.isLoading ? 'Loading…' : 'This activity no longer exists.'}</AppText>
      </Screen>
    );
  }

  // Full access changes any activity; anyone with a sign-in changes their own.
  const canEdit = canManage(me) || me?.id === activity.memberId;
  const who = members.find((m) => m.id === activity.memberId)?.name ?? 'Someone';
  const helper = members.find((m) => m.id === activity.helperMemberId)?.name;

  if (!canEdit) {
    return (
      <Screen>
        <Stack.Screen options={{ title: activity.title }} />
        <Card>
          <AppText variant="subtitle">
            {who}: {activity.title}
          </AppText>
          <AppText muted>{describeRule(parseRule(activity.repeatRule))}</AppText>
          {activity.place ? <AppText muted>{activity.place}</AppText> : null}
          <AppText muted>{helper ? `${helper} helps` : 'No helper set'}</AppText>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: activity.title }} />
      <ActivityForm
        initial={activityToDraft(activity)}
        members={members}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) => save.mutate({ id: activity.id, input: activityDraftToInput(draft) }, { onSuccess: () => router.back() })}
      />
      <Card style={{ gap: theme.spacing.sm }}>
        {remove.error ? <AppText variant="caption" colour={theme.colours.danger}>{errorText(remove.error)}</AppText> : null}
        <Button
          label="Delete activity"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm(`Delete ${activity.title}?`, 'This removes every time it repeats.', 'Delete')) {
              remove.mutate(activity.id, { onSuccess: () => router.back() });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
