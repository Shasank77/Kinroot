import { Stack, useLocalSearchParams } from 'expo-router';
import { can } from '@/domain/access';

import { EventForm } from '@/components/calendar/EventForm';
import { ReminderCard } from '@/components/reminders/ReminderPicker';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { errorText, useDeleteEvent, useEvent, useMembers, useMyHousehold, useSaveEvent } from '@/data/hooks';
import { draftToEvent, eventToDraft } from '@/domain/eventInput';
import { describeRule, parseRule } from '@/domain/recurrence';
import { eventStart, formatClock, isMine } from '@/domain/timeline';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { useTheme } from '@/theme';

export default function EditEventScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data ?? [];
  const event = useEvent(id);
  const update = useSaveEvent();
  const remove = useDeleteEvent();

  if (!event.data) {
    return (
      <Screen>
        <AppText muted>{event.isLoading ? 'Loading…' : 'This event no longer exists.'}</AppText>
      </Screen>
    );
  }

  const value = event.data;
  const start = eventStart(value);

  const myReminder = value.allDay ? null : (
    <ReminderCard
      target={{ eventId: value.id }}
      plan={{
        reminder: value.reminder,
        repeats: !!value.repeatRule,
        mine: (meId) => isMine({ kind: 'event', memberIds: value.memberIds }, meId),
      }}
    />
  );

  // The database holds the same rule.
  if (!can(me, 'calendar', 'edit')) {
    return (
      <Screen>
        <Stack.Screen options={{ title: value.title }} />
        <Card>
          <AppText variant="subtitle">{value.title}</AppText>
          <AppText muted>
            {start.toDateString()}
            {value.allDay ? ', all day' : `, ${formatClock(start)}`}
          </AppText>
          <AppText muted>{describeRule(parseRule(value.repeatRule))}</AppText>
        </Card>
        {myReminder}
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: value.title }} />
      {value.repeatRule ? (
        <AppText variant="caption" muted>
          Changes apply to every time this event repeats.
        </AppText>
      ) : null}
      <EventForm
        savedReminder={value.reminder}
        initial={eventToDraft(value)}
        members={members}
        submitLabel="Save"
        busy={update.isPending}
        serverError={errorText(update.error)}
        onSubmit={(draft, reminder) => update.mutate({ id: value.id, input: { ...draftToEvent(draft), reminder: reminder.shared } }, { onSuccess: () => finishForm(`${draft.title.trim()} saved`) })}
      />
      {myReminder}
      <Card style={{ gap: theme.spacing.sm }}>
        {remove.error ? (
          <ErrorText>
            {errorText(remove.error)}
          </ErrorText>
        ) : null}
        <Button
          label="Delete event"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            const what = value.repeatRule ? 'This deletes every time it repeats.' : 'This cannot be undone.';
            if (await confirm(`Delete ${value.title}?`, what, 'Delete')) {
              remove.mutate(value.id, { onSuccess: () => finishForm(`${value.title} deleted`) });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
