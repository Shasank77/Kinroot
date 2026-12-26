import { router, Stack, useLocalSearchParams } from 'expo-router';
import { can } from '@/domain/access';

import { PlaceCard } from '@/components/calendar/PlaceCard';
import { EventForm } from '@/components/calendar/EventForm';
import { ReminderCard } from '@/components/reminders/ReminderPicker';
import { MissingItem } from '@/components/MissingItem';
import { AppText, Button, Card, CardTitle, ErrorText, Screen } from '@/components/ui';
import { errorText, useDeleteEvent, useEvent, useLoadedTicks, useMembers, useMyHousehold, useSaveEvent } from '@/data/hooks';
import { useReminders } from '@/data/reminders';
import { changedParts } from '@/domain/editing';
import { draftToEvent, EVENT_PARTS, eventToDraft } from '@/domain/eventInput';
import { describeRule, parseRule } from '@/domain/recurrence';
import { findReminder } from '@/domain/reminders';
import { eventStart, formatClock, isMine } from '@/domain/timeline';
import { finishForm } from '@/lib/leaveForm';
import { saveEdit } from '@/lib/saveEdit';
import { deleteWithUndo } from '@/lib/undo';
import { useTheme } from '@/theme';

export default function EditEventScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data ?? [];
  const event = useEvent(id);
  const update = useSaveEvent();
  const remove = useDeleteEvent();
  const restore = useSaveEvent();
  const loadedTicks = useLoadedTicks();
  const reminders = useReminders().data ?? [];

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
          {value.steps?.length ? <AppText>Steps: {value.steps.join(', ')}</AppText> : null}
        </Card>
        <PlaceCard place={value.place} />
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
      <PlaceCard place={value.place} />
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
          onPress={() => {
            // Read now, because they go with the plan.
            const ticks = loadedTicks({ eventId: value.id }, value.steps);
            return deleteWithUndo({
              name: value.title,
              ask: value.repeatRule ? 'This deletes every time it repeats.' : undefined,
              remove,
              id: value.id,
              restore: () => restore.mutateAsync({ input: value, ticks, myReminder: findReminder(reminders, { eventId: value.id }) }),
            });
          }}
        />
      </Card>
    </Screen>
  );
}
