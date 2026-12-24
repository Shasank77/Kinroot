import { useLocalSearchParams } from 'expo-router';

import { WorkForm } from '@/components/work/WorkForm';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { errorText, useAllJobs, useDeleteWork, useJobs, useUpdateWork, useWorkEntries } from '@/data/hooks';
import { parseDate } from '@/domain/eventInput';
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
  const entry = entries.data?.find((e) => e.id === id);

  if (!entry || !jobs.data || !allJobs.data) {
    return (
      <Screen>
        <AppText muted>{entries.isLoading || jobs.isLoading || allJobs.isLoading ? 'Loading…' : 'This work entry no longer exists.'}</AppText>
      </Screen>
    );
  }

  return (
    <Screen>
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
            if (await confirm('Delete this work entry?', 'This cannot be undone.', 'Delete')) {
              remove.mutate(entry.id, { onSuccess: () => finishForm('Work entry deleted') });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
