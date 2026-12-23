import { useState } from 'react';

import { AppText, Button, Card, ChoiceChips, TextField } from '@/components/ui';
import {
  CHALLENGE_IDEAS,
  CHALLENGE_LENGTHS,
  draftToChallenge,
  validateChallengeDraft,
  type ChallengeDraft,
  type ChallengeDraftErrors,
  type ChallengeInput,
} from '@/domain/challenges';
import { useTheme } from '@/theme';

interface ChallengeFormProps {
  initial: ChallengeDraft;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(input: ChallengeInput): void;
}

export function ChallengeForm({ initial, submitLabel, busy, serverError, onSubmit }: ChallengeFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<ChallengeDraftErrors>({});
  const update = (patch: Partial<ChallengeDraft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <ChoiceChips
        label="Ideas"
        value={draft.title}
        onChange={(title) => update({ title })}
        options={CHALLENGE_IDEAS.map((idea) => ({ value: idea, label: idea }))}
      />
      <TextField label="Name" value={draft.title} onChangeText={(title) => update({ title })} error={errors.title} />
      <ChoiceChips label="How long" value={draft.days} onChange={(days) => update({ days })} options={CHALLENGE_LENGTHS} />
      <TextField
        label="Starts"
        value={draft.startsOn}
        onChangeText={(startsOn) => update({ startsOn })}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        error={errors.startsOn}
      />
      <TextField
        label="Goal for the whole family, in active minutes"
        value={draft.goal}
        onChangeText={(goal) => update({ goal })}
        keyboardType="number-pad"
        error={errors.goal}
      />
      {serverError ? (
        <AppText variant="caption" colour={theme.colours.danger}>
          {serverError}
        </AppText>
      ) : null}
      <Button
        label={submitLabel}
        loading={busy}
        onPress={() => {
          const found = validateChallengeDraft(draft);
          setErrors(found);
          if (Object.keys(found).length === 0) onSubmit(draftToChallenge(draft));
        }}
      />
    </Card>
  );
}
