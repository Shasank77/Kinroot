import { useLocalSearchParams } from 'expo-router';

import { EventForm } from '@/components/calendar/EventForm';
import { Screen } from '@/components/ui';
import { errorText, useSaveEvent, useMembers } from '@/data/hooks';
import { draftToEvent, newEventDraft, parseDate } from '@/domain/eventInput';
import { finishForm } from '@/lib/leaveForm';

export default function NewEventScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const members = useMembers().data ?? [];
  const create = useSaveEvent();
  const day = (date && parseDate(date)) || new Date();
  return (
    <Screen>
      <EventForm
        isNew
        initial={newEventDraft(day)}
        members={members}
        submitLabel="Add to calendar"
        busy={create.isPending}
        serverError={errorText(create.error)}
        onSubmit={(draft, reminder) => create.mutate({ input: { ...draftToEvent(draft), reminder: reminder.shared }, myReminder: reminder.mine }, { onSuccess: () => finishForm(`${draft.title.trim()} added`) })}
      />
    </Screen>
  );
}
