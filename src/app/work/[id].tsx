import { router, useLocalSearchParams } from 'expo-router';

import { WorkForm } from '@/components/work/WorkForm';
import { MissingItem } from '@/components/MissingItem';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { errorText, useAllJobs, useDeleteWork, useJobs, useUpdateWork, useWorkAnyway, useWorkEntries } from '@/data/hooks';
import { parseDate, toDateText } from '@/domain/eventInput';
import { isPaidLeave } from '@/domain/pay';
import { addDays } from '@/domain/recurrence';
import { workDraftToInput, workToDraft } from '@/domain/workInput';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { useTheme } from '@/theme';

export default function EditWorkScreen() {
  const theme = useTheme();
  const { id, date } = useLocalSearchParams<{ id: string; date?: string }>();
  const day = (date && parseDate(date)) || new Date();
  const jobs = useJobs();
  const allJobs = useAllJobs();
  // The entry is looked up around the day it was opened from.
  const entries = useWorkEntries(addDays(day, -1), addDays(day, 2));
  const update = useUpdateWork();
  const remove = useDeleteWork();
  const workAnyway = useWorkAnyway();
  const entry = entries.data?.find((e) => e.id === id);

  if (!entry || !jobs.data || !allJobs.data) {
    return <MissingItem needs={[entries, jobs, allJobs]} gone="This work entry no longer exists." />;
  }

  const job = allJobs.data.find((j) => j.id === entry.jobId);
  return (
    <Screen>
      {entry.off ? (
        <Card style={{ gap: theme.spacing.sm }}>
          <AppText>
            {entry.timeOffId ? 'You planned time off on this day' : 'This is a public holiday you have off'}, so this shift doesn’t count as work.
            {job && isPaidLeave(entry, job) ? ' It counts as paid leave.' : ''}
          </AppText>
          {workAnyway.error ? <ErrorText>{errorText(workAnyway.error)}</ErrorText> : null}
          <Button
            label="I’m working this shift"
            variant="secondary"
            loading={workAnyway.isPending}
            onPress={() => workAnyway.mutate(entry.id, { onSuccess: () => finishForm('Shift is back on') })}
          />
        </Card>
      ) : null}
      {entry.regularShiftId ? (
        <Card style={{ gap: theme.spacing.sm }}>
          <AppText>This is one of your regular shifts. What you change here is for this day only.</AppText>
          <Button
            label="Change all regular shifts"
            variant="secondary"
            onPress={() => router.push({ pathname: '/regular-shift/[id]', params: { id: entry.regularShiftId! } })}
          />
        </Card>
      ) : null}
      <WorkForm
        entryId={entry.id}
        initial={workToDraft(entry)}
        // Its own job stays a choice after it's archived.
        jobs={allJobs.data.filter((j) => j.id === entry.jobId || jobs.data.some((active) => active.id === j.id))}
        submitLabel="Save"
        busy={update.isPending}
        serverError={errorText(update.error)}
        onSubmit={(draft) => update.mutate({ id: entry.id, input: workDraftToInput(draft) }, { onSuccess: () => finishForm('Work entry saved') })}
      />
      <Card style={{ gap: theme.spacing.sm }}>
        {jobs.data.some((active) => active.id === entry.jobId) ? (
          <Button
            label="Copy to another day"
            variant="secondary"
            onPress={() => router.replace({ pathname: '/work/new', params: { copy: entry.id, on: toDateText(new Date(entry.startsAt)) } })}
          />
        ) : null}
        {remove.error ? (
          <ErrorText>
            {errorText(remove.error)}
          </ErrorText>
        ) : null}
        <Button
          label="Delete entry"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm('Delete this work entry?', entry.regularShiftId ? 'Only this day’s shift goes. Your other regular shifts stay.' : 'This cannot be undone.', 'Delete')) {
              remove.mutate(entry.id, { onSuccess: () => finishForm('Work entry deleted') });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
