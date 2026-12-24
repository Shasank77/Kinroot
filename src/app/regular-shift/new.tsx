import { router } from 'expo-router';

import { NeedsAccess } from '@/components/NoAccess';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { RegularShiftForm } from '@/components/work/RegularShiftForm';
import { errorText, useJobs, useSaveRegularShift } from '@/data/hooks';
import { draftToRegularShift, newRegularShiftDraft } from '@/domain/regularShifts';
import { finishForm } from '@/lib/leaveForm';
import { useToday } from '@/lib/useNow';

export default function NewRegularShiftScreen() {
  return (
    <NeedsAccess area="workTimes" level="own" adultsOnly to="add shifts">
      <NewRegularShiftForm />
    </NeedsAccess>
  );
}

function NewRegularShiftForm() {
  const today = useToday();
  const jobs = useJobs().data;
  const save = useSaveRegularShift();
  if (!jobs) return <Screen><AppText muted>Loading…</AppText></Screen>;
  if (jobs.length === 0) {
    return (
      <Screen>
        <Card>
          <AppText>Add the job first, then set its regular shifts.</AppText>
          <Button label="Add a job or client" onPress={() => router.replace('/job/new')} />
        </Card>
      </Screen>
    );
  }
  return (
    <Screen>
      <RegularShiftForm
        initial={newRegularShiftDraft(today, jobs[0])}
        jobs={jobs}
        submitLabel="Add regular shifts"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) =>
          save.mutate(
            { input: draftToRegularShift(draft, jobs.find((j) => j.id === draft.jobId)) },
            { onSuccess: () => finishForm('Regular shifts added') },
          )
        }
      />
    </Screen>
  );
}
