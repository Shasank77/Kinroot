import { router, Stack, useLocalSearchParams } from 'expo-router';

import { WorkoutForm } from '@/components/health/WorkoutForm';
import { AppText, Button, Card, Screen } from '@/components/ui';
import { useDeleteWorkout, useSaveWorkout, useWorkout } from '@/data/health';
import { errorText } from '@/data/hooks';
import { draftToWorkout, workoutToDraft } from '@/domain/workoutInput';
import { confirm } from '@/lib/confirm';
import { useTheme } from '@/theme';

export default function EditWorkoutScreen() {
  const theme = useTheme();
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
          save.mutate({ id: value.id, input: draftToWorkout(draft, value.doneAt, new Date()) }, { onSuccess: () => router.back() })
        }
      />
      <Card>
        {remove.error ? <AppText colour={theme.colours.danger}>{errorText(remove.error)}</AppText> : null}
        <Button
          label="Delete workout"
          variant="danger"
          loading={remove.isPending}
          onPress={async () => {
            if (await confirm(`Delete ${value.title}?`, 'This cannot be undone.', 'Delete')) {
              remove.mutate(value.id, { onSuccess: () => router.back() });
            }
          }}
        />
      </Card>
    </Screen>
  );
}
