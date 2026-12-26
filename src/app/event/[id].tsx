import { router, Stack, useLocalSearchParams } from 'expo-router';
import { can } from '@/domain/access';

import { EventForm } from '@/components/calendar/EventForm';
import { ReminderCard } from '@/components/reminders/ReminderPicker';
import { MissingItem } from '@/components/MissingItem';
import { AppText, Button, Card, CardTitle, ErrorText, Screen } from '@/components/ui';
import { errorText, useDeleteEvent, useEvent, useMembers, useMyHousehold, useSaveEvent } from '@/data/hooks';
import { changedParts } from '@/domain/editing';
import { draftToEvent, EVENT_PARTS, eventToDraft } from '@/domain/eventInput';
import { describeRule, parseRule } from '@/domain/recurrence';
import { eventStart, formatClock, isMine } from '@/domain/timeline';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { saveEdit } from '@/lib/saveEdit';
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
    return <MissingItem needs={[event]} gone="This event no longer exists." />;
  }

  const value = event.data;
  const start = eventStart(value);

  // The database holds the same rule.
  if (!can(me, 'calendar', 'edit')) {
    return (
      <Screen>
        <Stack.Screen options={{ title: value.title }} />
        <Card>
          <CardTitle>{value.title}</CardTitle>
          <AppText muted>
            {start.toDateString()}
            {value.allDay ? ', all day' : `, ${formatClock(start)}`}
          </AppText>
          <AppText muted>{describeRule(parseRule(value.repeatRule))}</AppText>
        </Card>
        {value.allDay ? null : (
          <ReminderCard
            target={{ eventId: value.id }}
            plan={{
              reminder: value.reminder,
              repeats: !!value.repeatRule,
              mine: (meId) => isMine({ kind: 'event', memberIds: value.memberIds }, meId),
            }}
          />
        )}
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
        version={value.updatedAt}
        target={{ eventId: value.id }}
        members={members}
        submitLabel="Save"
        busy={update.isPending}
        serverError={errorText(update.error)}
        onSubmit={(draft, reminder, source) =>
          saveEdit(
            update,
            {
              id: value.id,
              input: { ...draftToEvent(draft), reminder: reminder.shared },
              myReminder: reminder.mine,
              from: { version: source.version, changes: (latest) => changedParts(source.values, eventToDraft(latest), EVENT_PARTS) },
            },
            () => finishForm(`${draft.title.trim()} saved`),
          )
        }
      />
      <Card style={{ gap: theme.spacing.sm }}>
        <Button label="Copy to another day" variant="secondary" onPress={() => router.replace({ pathname: '/event/new', params: { copy: value.id } })} />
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
