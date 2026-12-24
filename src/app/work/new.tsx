import { useLocalSearchParams } from 'expo-router';

import { NeedsAccess } from '@/components/NoAccess';
import { WorkForm } from '@/components/work/WorkForm';
import { AppText, Screen } from '@/components/ui';
import { errorText, useAddWork, useJobs } from '@/data/hooks';
import { parseDate } from '@/domain/eventInput';
import { newWorkDraft, workDraftToInput } from '@/domain/workInput';
import { finishForm } from '@/lib/leaveForm';

export default function NewWorkScreen() {
  return (
    <NeedsAccess area="workTimes" level="own" adultsOnly to="log work">
      <NewWorkForm />
    </NeedsAccess>
  );
}

function NewWorkForm() {
  const { date } = useLocalSearchParams<{ date?: string }>();
  const jobs = useJobs();
  const add = useAddWork();
  if (!jobs.data) return <Screen><AppText muted>Loading…</AppText></Screen>;
  const day = (date && parseDate(date)) || new Date();
  return (
    <Screen>
      <WorkForm
        initial={newWorkDraft(day, jobs.data[0])}
        jobs={jobs.data}
        submitLabel="Add to work log"
        busy={add.isPending}
        serverError={errorText(add.error)}
        onSubmit={(draft) => add.mutate([workDraftToInput(draft)], { onSuccess: () => finishForm('Added to your work log') })}
      />
    </Screen>
  );
}
