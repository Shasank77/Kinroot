import { useLocalSearchParams } from 'expo-router';

import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { TimeOffForm } from '@/components/work/TimeOffForm';
import { errorText, useDeleteTimeOff, useJobs, useSaveTimeOff, useTimeOff } from '@/data/hooks';
import { addDays } from '@/domain/recurrence';
import { draftToTimeOff, timeOffToDraft } from '@/domain/timeOff';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';
import { useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

export default function EditTimeOffScreen() {
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Past time off opens too, from an earlier day on Today.
  const list = useTimeOff(addDays(useToday(), -366));
  const jobs = useJobs().data;
  const save = useSaveTimeOff();
  const remove = useDeleteTimeOff();
  const off = list.data?.find((t) => t.id === id);

  if (!off || !jobs) {
    return (
      <Screen>
        <AppText muted>{list.isLoading || !jobs ? 'Loading…' : 'This time off no longer exists.'}</AppText>
      </Screen>
    );
  }

  const asksPaid = off.paid || jobs.some((j) => j.kind === 'employer');
  return (
    <Screen>
      <TimeOffForm
        id={off.id}
        initial={timeOffToDraft(off)}
        asksPaid={asksPaid}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) =>
          save.mutate({ id: off.id, input: draftToTimeOff(draft, asksPaid) }, { onSuccess: () => finishForm('Time off saved') })
        }
      />
      <Card style={{ gap: theme.spacing.sm }}>
        {remove.error ? <ErrorText>{errorText(remove.error)}</ErrorText> : null}
        <Button
          label="Cancel this time off"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm('Cancel this time off?', 'Your shifts on these days come back.', 'Cancel time off')) {
              remove.mutate(off.id, { onSuccess: () => finishForm('Time off cancelled') });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
