import { useState } from 'react';
import { Switch, View } from 'react-native';

import { AppText, Button, Card, ChoiceChips, DateField, ErrorText, TextField, TimeField } from '@/components/ui';
import { validateWorkoutDraft, WORKOUT_IDEAS, type WorkoutDraft, type WorkoutDraftErrors } from '@/domain/workoutInput';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useRevealError } from '@/lib/revealError';
import { useTheme } from '@/theme';

interface WorkoutFormProps {
  initial: WorkoutDraft;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: WorkoutDraft): void;
}

export function WorkoutForm({ initial, submitLabel, busy, serverError, onSubmit }: WorkoutFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState(initial);
  useUnsavedGuard(draft);
  const revealError = useRevealError();
  const [errors, setErrors] = useState<WorkoutDraftErrors>({});
  const update = (patch: Partial<WorkoutDraft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <ChoiceChips
        label="Ideas"
        value={draft.title}
        onChange={(title) => update({ title })}
        options={WORKOUT_IDEAS.map((idea) => ({ value: idea, label: idea }))}
      />
      <TextField label="What will you do?" value={draft.title} onChangeText={(title) => update({ title })} error={errors.title} />
      <DateField
        label="Date"
        value={draft.date}
        onChange={(date) => update({ date })}
        error={errors.date}
      />
      <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
        <View style={{ flex: 1 }}>
          <TimeField
            label="Starts"
            value={draft.startTime}
            onChange={(startTime) => update({ startTime })}
            error={errors.startTime}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label="Minutes"
            value={draft.minutes}
            onChangeText={(minutes) => update({ minutes })}
            keyboardType="number-pad"
            error={errors.minutes}
          />
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <AppText>Done</AppText>
        <Switch
          accessibilityLabel="Done"
          value={draft.done}
          onValueChange={(done) => update({ done })}
          trackColor={{ true: theme.colours.primaryFill, false: theme.colours.outline }}
        />
      </View>
      {serverError ? (
        <ErrorText>
          {serverError}
        </ErrorText>
      ) : null}
      <Button
        label={submitLabel}
        loading={busy}
        onPress={() => {
          const found = validateWorkoutDraft(draft);
          setErrors(found);
          if (Object.keys(found).length === 0) onSubmit(draft);
          else revealError();
        }}
      />
    </Card>
  );
}
