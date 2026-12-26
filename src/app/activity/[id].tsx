import { Stack, useLocalSearchParams } from 'expo-router';
import { can } from '@/domain/access';

import { PlaceCard } from '@/components/calendar/PlaceCard';
import { ActivityForm } from '@/components/family/ActivityForm';
import { ReminderCard } from '@/components/reminders/ReminderPicker';
import { MissingItem } from '@/components/MissingItem';
import { AppText, Button, Card, CardTitle, ErrorText, Screen } from '@/components/ui';
import { errorText, useActivities, useDeleteActivity, useLoadedTicks, useMembers, useMyHousehold, usePeople, useSaveActivity } from '@/data/hooks';
import { ACTIVITY_PARTS, activityDraftToInput, activityToDraft } from '@/domain/activityInput';
import { useReminders } from '@/data/reminders';
import { changedParts } from '@/domain/editing';
import { describeRule, parseRule } from '@/domain/recurrence';
import { findReminder } from '@/domain/reminders';
import { finishForm } from '@/lib/leaveForm';
import { saveEdit } from '@/lib/saveEdit';
import { deleteWithUndo } from '@/lib/undo';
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
  const restore = useSaveActivity();
  const loadedTicks = useLoadedTicks();
  const reminders = useReminders().data ?? [];
  const activity = activities.data?.find((a) => a.id === id);

  if (!activity) {
    return <MissingItem needs={[activities]} gone="This activity no longer exists." />;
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
          <AppText muted>{helper ? `${helper} helps` : 'No helper set'}</AppText>
          {activity.steps?.length ? <AppText>Steps: {activity.steps.join(', ')}</AppText> : null}
        </Card>
        <PlaceCard place={activity.place} />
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
      <PlaceCard place={activity.place} />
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
          onPress={() => {
            // Read now, because they go with the plan.
            const ticks = loadedTicks({ activityId: activity.id }, activity.steps);
            return deleteWithUndo({
              name: activity.title,
              ask: activity.repeatRule ? 'This deletes every time it repeats.' : undefined,
              remove,
              id: activity.id,
              restore: () => restore.mutateAsync({ input: activity, ticks, myReminder: findReminder(reminders, { activityId: activity.id }) }),
            });
          }}
        />
      </Card>
    </Screen>
  );
}
