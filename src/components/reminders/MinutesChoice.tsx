import { ChoiceChips, TextField } from '@/components/ui';
import { REMINDER_CHOICES, type ReminderDraft } from '@/domain/reminders';

interface MinutesChoiceProps {
  label: string;
  value: Pick<ReminderDraft, 'choice' | 'custom'>;
  /** Offers "usual" first, in these words. Leave out when choosing the usual time itself. */
  usualLabel?: string;
  /** A quick choice to leave out, because "usual" already covers it. */
  hideMinutes?: number;
  error?: string;
  onChange(patch: Partial<ReminderDraft>): void;
}

/** How long before: quick choices, or a typed number of minutes. */
export function MinutesChoice({ label, value, usualLabel, hideMinutes, error, onChange }: MinutesChoiceProps) {
  const short = (minutes: number) => (minutes === 60 ? '1 hour' : `${minutes} min`);
  return (
    <>
      <ChoiceChips<ReminderDraft['choice']>
        label={label}
        value={value.choice}
        onChange={(choice) => onChange({ choice })}
        options={[
          ...(usualLabel === undefined ? [] : [{ value: 'usual' as const, label: usualLabel }]),
          ...REMINDER_CHOICES.filter((m) => m !== hideMinutes).map((m) => ({ value: `${m}` as const, label: short(m) })),
          { value: 'custom', label: 'Custom' },
        ]}
      />
      {value.choice === 'custom' ? (
        <TextField
          label="Minutes before"
          value={value.custom}
          onChangeText={(custom) => onChange({ custom })}
          placeholder="20"
          keyboardType="number-pad"
          error={error}
          hint="0 reminds you as it starts. 1440 is a day before."
        />
      ) : null}
    </>
  );
}
