import { router } from 'expo-router';

import { JobForm } from '@/components/work/JobForm';
import { Screen } from '@/components/ui';
import { errorText, useJobs, useSaveJob } from '@/data/hooks';
import { nextFreeColour } from '@/domain/memberInput';
import { jobDraftToInput, newJobDraft } from '@/domain/workInput';

export default function NewJobScreen() {
  const jobs = useJobs().data ?? [];
  const save = useSaveJob();
  return (
    <Screen>
      <JobForm
        initial={newJobDraft(nextFreeColour(jobs.map((j) => j.colour)))}
        submitLabel="Add job or client"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) => save.mutate({ input: jobDraftToInput(draft) }, { onSuccess: () => router.back() })}
      />
    </Screen>
  );
}
