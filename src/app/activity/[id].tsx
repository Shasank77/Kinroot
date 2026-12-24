import { Stack, useLocalSearchParams } from 'expo-router';
import { can } from '@/domain/access';

import { ActivityForm } from '@/components/family/ActivityForm';
import { ReminderCard } from '@/components/reminders/ReminderPicker';
import { AppText, Button, Card, CardTitle, ErrorText, Screen } from '@/components/ui';
import { errorText, useActivities, useDeleteActivity, useMembers, useMyHousehold, usePeople, useSaveActivity } from '@/data/hooks';
import { ACTIVITY_PARTS, activityDraftToInput, activityToDraft } from '@/domain/activityInput';
import { changedParts } from '@/domain/editing';
import { describeRule, parseRule } from '@/domain/recurrence';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { saveEdit } from '@/lib/saveEdit';
import { useTheme } from '@/theme';

export default function EditActivityScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data ?? [];
  const people = usePeople() ?? [];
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
  const who = people.find((m) => m.id === activity.memberId)?.name ?? 'Someone';
  const helper = people.find((m) => m.id === activity.helperMemberId)?.name;

  if (!canEdit) {
    return (
      <Screen>
        <Stack.Screen options={{ title: activity.title }} />
        <Card>
          <CardTitle>{who}: {activity.title}</CardTitle>
          <AppText muted>{describeRule(parseRule(activity.repeatRule))}</AppText>
          {activity.place ? <AppText muted>{activity.place}</AppText> : null}
          <AppText muted>{helper ? `${helper} helps` : 'No helper set'}</AppText>
        </Card>
        <ReminderCard
          target={{ activityId: activity.id }}
          plan={{
            reminder: activity.reminder,
            repeats: !!activity.repeatRule,
            mine: (meId) => activity.memberId === meId || activity.helperMemberId === meId,
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: activity.title }} />
      <ActivityForm
        savedReminder={activity.reminder}
        initial={activityToDraft(activity)}
        version={activity.updatedAt}
        target={{ activityId: activity.id }}
        members={members}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft, reminder, source) =>
          saveEdit(
            save,
            {
              id: activity.id,
              input: { ...activityDraftToInput(draft), reminder: reminder.shared },
              myReminder: reminder.mine,
              from: { version: source.version, changes: (latest) => changedParts(source.values, activityToDraft(latest), ACTIVITY_PARTS) },
            },
            () => finishForm(`${draft.title.trim()} saved`),
          )
        }
      />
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
