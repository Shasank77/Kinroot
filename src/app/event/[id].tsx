import { router, Stack, useLocalSearchParams } from 'expo-router';
import { canManage } from '@/domain/access';

import { EventForm } from '@/components/calendar/EventForm';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { errorText, useDeleteEvent, useEvent, useMembers, useMyHousehold, useUpdateEvent } from '@/data/hooks';
import { draftToEvent, eventToDraft } from '@/domain/eventInput';
import { describeRule, parseRule } from '@/domain/recurrence';
import { formatClock } from '@/domain/timeline';
import { confirm } from '@/lib/confirm';
import { useTheme } from '@/theme';

export default function EditEventScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useMyHousehold().data?.me;
  const members = useMembers().data ?? [];
  const event = useEvent(id);
  const update = useUpdateEvent();
  const remove = useDeleteEvent();

  if (!event.data) {
    return (
      <Screen>
        <AppText muted>{event.isLoading ? 'Loading…' : 'This event no longer exists.'}</AppText>
      </Screen>
    );
  }

  const value = event.data;
  const start = new Date(value.startsAt);

  // The database lets only full access change the calendar.
  if (!canManage(me)) {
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
        initial={eventToDraft(value)}
        members={members}
        submitLabel="Save"
        busy={update.isPending}
        serverError={errorText(update.error)}
        onSubmit={(draft) => update.mutate({ id: value.id, input: draftToEvent(draft) }, { onSuccess: () => router.back() })}
      />
      <Card style={{ gap: theme.spacing.sm }}>
        {remove.error ? (
          <AppText variant="caption" colour={theme.colours.danger}>
            {errorText(remove.error)}
          </AppText>
        ) : null}
        <Button
          label="Delete event"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            const what = value.repeatRule ? 'This deletes every time it repeats.' : 'This cannot be undone.';
            if (await confirm(`Delete ${value.title}?`, what, 'Delete')) {
              remove.mutate(value.id, { onSuccess: () => router.back() });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
