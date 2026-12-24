import { Redirect } from 'expo-router';

import { WorkoutForm } from '@/components/health/WorkoutForm';
import { Screen } from '@/components/ui';
import { useHealthSettings, useSaveWorkout } from '@/data/health';
import { errorText } from '@/data/hooks';
import { draftToWorkout, newWorkoutDraft } from '@/domain/workoutInput';
import { finishForm } from '@/lib/leaveForm';

export default function NewWorkoutScreen() {
  const settings = useHealthSettings();
  const save = useSaveWorkout();
  // Nothing is saved before the person turns My Health on.
  if (settings.data === null) return <Redirect href="/health" />;
  return (
    <Screen>
      <WorkoutForm
        initial={newWorkoutDraft(new Date())}
        submitLabel="Add workout"
        busy={save.isPending}
        serverError={errorText(save.error)}
        onSubmit={(draft) => save.mutate({ input: draftToWorkout(draft, null, new Date()) }, { onSuccess: () => finishForm(`${draft.title.trim()} added`) })}
      />
    </Screen>
  );
}
