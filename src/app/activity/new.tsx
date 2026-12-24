import { useLocalSearchParams } from 'expo-router';

import { NeedsAccess } from '@/components/NoAccess';
import { ActivityForm } from '@/components/family/ActivityForm';
import { Screen } from '@/components/ui';
import { errorText, useMembers, useSaveActivity } from '@/data/hooks';
import { activityDraftToInput, newActivityDraft } from '@/domain/activityInput';
import { finishForm } from '@/lib/leaveForm';

export default function NewActivityScreen() {
  return (
    <NeedsAccess area="schedules" to="add activities">
      <NewActivityForm />
    </NeedsAccess>
  );
}

function NewActivityForm() {
  const { memberId } = useLocalSearchParams<{ memberId?: string }>();
  const members = useMembers().data ?? [];
  const save = useSaveActivity();
  return (
    <Screen>
      <ActivityForm
        isNew
        initial={newActivityDraft(new Date(), memberId)}
        members={members}
        submitLabel="Add activity"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft, reminder) => save.mutate({ input: { ...activityDraftToInput(draft), reminder: reminder.shared }, myReminder: reminder.mine }, { onSuccess: () => finishForm(`${draft.title.trim()} added`) })}
      />
    </Screen>
  );
}
