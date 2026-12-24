import { NeedsAccess } from '@/components/NoAccess';
import { AppText, Screen } from '@/components/ui';
import { TimeOffForm } from '@/components/work/TimeOffForm';
import { errorText, useJobs, useSaveTimeOff } from '@/data/hooks';
import { draftToTimeOff, newTimeOffDraft } from '@/domain/timeOff';
import { finishForm } from '@/lib/leaveForm';
import { useToday } from '@/lib/useNow';

export default function NewTimeOffScreen() {
  return (
    <NeedsAccess area="workTimes" level="own" adultsOnly to="plan time off">
      <NewTimeOffForm />
    </NeedsAccess>
  );
}

function NewTimeOffForm() {
  const today = useToday();
  const jobs = useJobs().data;
  const save = useSaveTimeOff();
  if (!jobs) return <Screen><AppText muted>Loading…</AppText></Screen>;
  const asksPaid = jobs.some((j) => j.kind === 'employer');
  return (
    <Screen>
      <TimeOffForm
        initial={newTimeOffDraft(today)}
        asksPaid={asksPaid}
        submitLabel="Add time off"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) => save.mutate({ input: draftToTimeOff(draft, asksPaid) }, { onSuccess: () => finishForm('Time off added') })}
      />
    </Screen>
  );
}
