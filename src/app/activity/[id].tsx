import { Stack, useLocalSearchParams } from 'expo-router';
import { can } from '@/domain/access';

import { ActivityForm } from '@/components/family/ActivityForm';
import { ReminderCard } from '@/components/reminders/ReminderPicker';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { errorText, useActivities, useDeleteActivity, useMembers, useMyHousehold, useSaveActivity } from '@/data/hooks';
import { activityDraftToInput, activityToDraft } from '@/domain/activityInput';
import { describeRule, parseRule } from '@/domain/recurrence';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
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

  const canEdit = can(me, 'schedules', 'edit');
  const who = members.find((m) => m.id === activity.memberId)?.name ?? 'Someone';
  const helper = members.find((m) => m.id === activity.helperMemberId)?.name;

  const myReminder = (
    <ReminderCard
      target={{ activityId: activity.id }}
      plan={{
        reminder: activity.reminder,
        repeats: !!activity.repeatRule,
        mine: (meId) => activity.memberId === meId || activity.helperMemberId === meId,
      }}
    />
  );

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
        {myReminder}
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: activity.title }} />
      <ActivityForm
        savedReminder={activity.reminder}
        initial={activityToDraft(activity)}
        members={members}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft, reminder) => save.mutate({ id: activity.id, input: { ...activityDraftToInput(draft), reminder: reminder.shared } }, { onSuccess: () => finishForm(`${draft.title.trim()} saved`) })}
      />
      {myReminder}
      <Card style={{ gap: theme.spacing.sm }}>
        {remove.error ? <ErrorText>{errorText(remove.error)}</ErrorText> : null}
        <Button
          label="Delete activity"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm(`Delete ${activity.title}?`, 'This removes every time it repeats.', 'Delete')) {
              remove.mutate(activity.id, { onSuccess: () => finishForm(`${activity.title} deleted`) });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
