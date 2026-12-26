import { useLocalSearchParams } from 'expo-router';

import { NeedsAccess } from '@/components/NoAccess';
import { EventForm } from '@/components/calendar/EventForm';
import { AppText, LoadingScreen, Screen } from '@/components/ui';
import { errorText, useEvent, useSaveEvent, useMembers } from '@/data/hooks';
import { copyEvent, draftToEvent, newEventDraft, parseDate } from '@/domain/eventInput';
import { finishForm } from '@/lib/leaveForm';

export default function NewEventScreen() {
  return (
    <NeedsAccess area="calendar" to="add to the calendar">
      <NewEventForm />
    </NeedsAccess>
  );
}

function NewEventForm() {
  const { date, copy } = useLocalSearchParams<{ date?: string; copy?: string }>();
  const members = useMembers();
  const original = useEvent(copy);
  const create = useSaveEvent();
  if (members.isLoading || (copy && original.isLoading)) return <LoadingScreen />;
  const people = members.data ?? [];
  const copied = copy ? original.data : null;
  const draft = copied ? copyEvent(copied, new Date()) : newEventDraft((date && parseDate(date)) || new Date());
  return (
    <Screen>
      {copied ? <AppText muted>A copy of {copied.title}. Check the date before you add it.</AppText> : null}
      <EventForm
        isNew
        // Leaves out anyone who has left the household since.
        initial={{ ...draft, memberIds: draft.memberIds.filter((id) => people.some((m) => m.id === id)) }}
        savedReminder={copied?.reminder}
        members={people}
        submitLabel="Add to calendar"
        busy={create.isPending}
        serverError={errorText(create.error)}
        onSubmit={(value, reminder) => create.mutate({ input: { ...draftToEvent(value), reminder: reminder.shared }, myReminder: reminder.mine }, { onSuccess: () => finishForm(`${value.title.trim()} added`) })}
      />
    </Screen>
  );
}
