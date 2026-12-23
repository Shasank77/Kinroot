import { useState } from 'react';
import { Switch, View } from 'react-native';

import { AppText, Button, Card, ChoiceChips, TextField } from '@/components/ui';
import { validateWorkoutDraft, WORKOUT_IDEAS, type WorkoutDraft, type WorkoutDraftErrors } from '@/domain/workoutInput';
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
      <TextField
        label="Date"
        value={draft.date}
        onChangeText={(date) => update({ date })}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        error={errors.date}
      />
      <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
        <View style={{ flex: 1 }}>
          <TextField
            label="Starts"
            value={draft.startTime}
            onChangeText={(startTime) => update({ startTime })}
            placeholder="6:30 am"
            autoCapitalize="none"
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
          trackColor={{ true: theme.colours.primary, false: theme.colours.border }}
        />
      </View>
      {serverError ? (
        <AppText variant="caption" colour={theme.colours.danger}>
          {serverError}
        </AppText>
      ) : null}
      <Button
        label={submitLabel}
        loading={busy}
        onPress={() => {
          const found = validateWorkoutDraft(draft);
          setErrors(found);
          if (Object.keys(found).length === 0) onSubmit(draft);
        }}
      />
    </Card>
  );
}
