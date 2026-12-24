import { Stack, useLocalSearchParams } from 'expo-router';

import { WorkoutForm } from '@/components/health/WorkoutForm';
import { AppText, Button, Card, ErrorText, Screen } from '@/components/ui';
import { useDeleteWorkout, useSaveWorkout, useWorkout } from '@/data/health';
import { errorText } from '@/data/hooks';
import { draftToWorkout, workoutToDraft } from '@/domain/workoutInput';
import { confirm } from '@/lib/confirm';
import { finishForm } from '@/lib/leaveForm';

export default function EditWorkoutScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const workout = useWorkout(id);
  const save = useSaveWorkout();
  const remove = useDeleteWorkout();

  if (!workout.data) {
    return (
      <Screen>
        <AppText muted>{workout.error ? errorText(workout.error) : workout.data === null ? 'This workout no longer exists.' : 'Loading…'}</AppText>
      </Screen>
    );
  }

  const value = workout.data;
  return (
    <Screen>
      <Stack.Screen options={{ title: value.title }} />
      <WorkoutForm
        initial={workoutToDraft(value)}
        submitLabel="Save"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) =>
          save.mutate({ id: value.id, input: draftToWorkout(draft, value.doneAt, new Date()) }, { onSuccess: () => finishForm(`${draft.title.trim()} saved`) })
        }
      />
      <Card>
        {remove.error ? <ErrorText variant="body">{errorText(remove.error)}</ErrorText> : null}
        <Button
          label="Delete workout"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm(`Delete ${value.title}?`, 'This cannot be undone.', 'Delete')) {
              remove.mutate(value.id, { onSuccess: () => finishForm(`${value.title} deleted`) });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
