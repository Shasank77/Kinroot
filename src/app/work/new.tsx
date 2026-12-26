import { router, useLocalSearchParams } from 'expo-router';

import { NeedsAccess } from '@/components/NoAccess';
import { WorkForm } from '@/components/work/WorkForm';
import { AppText, Button, Card, LoadingScreen, Screen } from '@/components/ui';
import { errorText, useAddWork, useJobs, useWorkEntries } from '@/data/hooks';
import { parseDate } from '@/domain/eventInput';
import { addDays } from '@/domain/recurrence';
import { formatDay } from '@/domain/timeline';
import { copyWork, lastTimes, newWorkDraft, workDraftToInput } from '@/domain/workInput';
import { finishForm } from '@/lib/leaveForm';
import { useToday } from '@/lib/useNow';

export default function NewWorkScreen() {
  return (
    <NeedsAccess area="workTimes" level="own" adultsOnly to="log work">
      <NewWorkForm />
    </NeedsAccess>
  );
}

/** How far around the day to look for the last shift at a job. */
const LOOK_DAYS = 62;

function NewWorkForm() {
  const { date, copy, on } = useLocalSearchParams<{ date?: string; copy?: string; on?: string }>();
  const today = useToday();
  const jobs = useJobs();
  const add = useAddWork();
  const recent = useWorkEntries(addDays(today, -LOOK_DAYS), addDays(today, LOOK_DAYS));
  // The entry being copied is looked up around its own day, which can be long ago.
  const copiedDay = (on && parseDate(on)) || today;
  const around = useWorkEntries(addDays(copiedDay, -1), addDays(copiedDay, 2));
  if (!jobs.data || recent.isLoading || (copy && around.isLoading)) return <LoadingScreen />;
  const now = new Date();
  const day = (date && parseDate(date)) || now;
  const timesFor = (jobId: string) => lastTimes(recent.data ?? [], jobId, now);
  // An archived job takes no new work.
  const copied = around.data?.find((e) => e.id === copy && jobs.data.some((j) => j.id === e.jobId));
  const fresh = newWorkDraft(day, jobs.data[0]);
  return (
    <Screen>
      {copied ? <AppText muted>A copy of {formatDay(new Date(copied.startsAt))}, a week later. Check the date before you add it.</AppText> : null}
      <WorkForm
        initial={copied ? copyWork(copied, today) : { ...fresh, ...timesFor(fresh.jobId) }}
        timesFor={copied ? undefined : timesFor}
        jobs={jobs.data}
        submitLabel="Add to work log"
        busy={add.isPending}
        serverError={errorText(add.error)}
        onSubmit={(draft) => add.mutate([workDraftToInput(draft)], { onSuccess: () => finishForm('Added to your work log') })}
      />
      {copied ? null : (
        <Card>
          <AppText muted>Is this shift the same every week? Set it once instead.</AppText>
          <Button label="Set up regular shifts" variant="secondary" onPress={() => router.replace('/regular-shift/new')} />
        </Card>
      )}
    </Screen>
  );
}
