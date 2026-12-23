import { router, useLocalSearchParams } from 'expo-router';

import { ActivityForm } from '@/components/family/ActivityForm';
import { Screen } from '@/components/ui';
import { errorText, useMembers, useSaveActivity } from '@/data/hooks';
import { activityDraftToInput, newActivityDraft } from '@/domain/activityInput';

export default function NewActivityScreen() {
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
        onSubmit={(draft, reminder) => save.mutate({ input: { ...activityDraftToInput(draft), reminder: reminder.shared }, myReminder: reminder.mine }, { onSuccess: () => router.back() })}
      />
    </Screen>
  );
}
