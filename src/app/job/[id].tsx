import { Stack, useLocalSearchParams } from 'expo-router';

import { JobForm } from '@/components/work/JobForm';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { errorText, useArchiveJob, useJobs, useMoney, useRateRules, useSaveJob } from '@/data/hooks';
import { jobDraftToInput, jobToDraft, ratesToRules, rulesToRates } from '@/domain/workInput';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { useTheme } from '@/theme';

export default function EditJobScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const jobs = useJobs();
  const { currency, settings } = useMoney();
  const save = useSaveJob();
  const archive = useArchiveJob();
  const job = jobs.data?.find((j) => j.id === id);
  const rates = useRateRules(id ? [id] : []);

  if (!job || !rates.data || !settings) {
    return (
      <Screen>
        <AppText muted>{jobs.isLoading || rates.isLoading || !settings ? 'Loading…' : 'This job is no longer in your list.'}</AppText>
      </Screen>
    );
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: job.name }} />
      <JobForm
        initial={{ ...jobToDraft(job), currency }}
        initialRates={rulesToRates(rates.data.get(job.id) ?? [])}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft, rateDraft) =>
          save.mutate(
            { id: job.id, input: jobDraftToInput(draft), rules: ratesToRules(rateDraft) },
            { onSuccess: () => finishForm(`${draft.name.trim()} saved`) },
          )
        }
      />
      <Card style={{ gap: theme.spacing.sm }}>
        <AppText muted>Archiving hides this job. Its logged work stays saved for your records.</AppText>
        {archive.error ? (
          <ErrorText>
            {errorText(archive.error)}
          </ErrorText>
        ) : null}
        <Button
          label="Archive job"
          variant="danger"
          loading={archive.isPending}
          onPress={async () => {
            if (await confirm(`Archive ${job.name}?`, 'You can no longer log work for it.', 'Archive')) {
              archive.mutate(job.id, { onSuccess: () => finishForm(`${job.name} archived`) });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
