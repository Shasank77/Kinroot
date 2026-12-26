import { useLocalSearchParams } from 'expo-router';

import { MissingItem } from '@/components/MissingItem';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { RegularShiftForm } from '@/components/work/RegularShiftForm';
import { errorText, useAllJobs, useDeleteRegularShift, useJobs, useRegularShifts, useSaveRegularShift } from '@/data/hooks';
import { draftToRegularShift, regularShiftToDraft } from '@/domain/regularShifts';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { useTheme } from '@/theme';

export default function EditRegularShiftScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const shifts = useRegularShifts();
  const jobs = useJobs();
  const allJobs = useAllJobs();
  const save = useSaveRegularShift();
  const remove = useDeleteRegularShift();
  const shift = shifts.data?.find((s) => s.id === id);

  if (!shift || !jobs.data || !allJobs.data) {
    return <MissingItem needs={[shifts, jobs, allJobs]} gone="These regular shifts no longer exist." />;
  }

  return (
    <Screen>
      <RegularShiftForm
        editingId={shift.id}
        initial={regularShiftToDraft(shift)}
        // Its own job stays a choice after it's archived.
        jobs={allJobs.data.filter((j) => j.id === shift.jobId || jobs.data.some((active) => active.id === j.id))}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) =>
          save.mutate(
            { id: shift.id, input: draftToRegularShift(draft, allJobs.data?.find((j) => j.id === draft.jobId)) },
            { onSuccess: () => finishForm('Regular shifts saved') },
          )
        }
      />
      <Card style={{ gap: theme.spacing.sm }}>
        <AppText muted>Stopping takes the coming shifts away. Past ones stay in your work log.</AppText>
        {remove.error ? <ErrorText>{errorText(remove.error)}</ErrorText> : null}
        <Button
          label="Stop regular shifts"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm('Stop these regular shifts?', 'All the coming ones are deleted, also those you changed yourself.', 'Stop')) {
              remove.mutate(shift.id, { onSuccess: () => finishForm('Regular shifts stopped') });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
