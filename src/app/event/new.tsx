import { router, useLocalSearchParams } from 'expo-router';

import { EventForm } from '@/components/calendar/EventForm';
import { Screen } from '@/components/ui';
import { errorText, useCreateEvent, useMembers } from '@/data/hooks';
import { draftToEvent, newEventDraft, parseDate } from '@/domain/eventInput';

export default function NewEventScreen() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const members = useMembers().data ?? [];
  const create = useCreateEvent();
  const day = (date && parseDate(date)) || new Date();
  return (
    <Screen>
      <EventForm
        initial={newEventDraft(day)}
        members={members}
        submitLabel="Add to calendar"
        busy={create.isPending}
        serverError={errorText(create.error)}
        onSubmit={(draft) => create.mutate(draftToEvent(draft), { onSuccess: () => router.back() })}
      />
    </Screen>
  );
}
