import { useState } from 'react';

import { AppText, Button, Card, ChoiceChips, ColourPicker, TextField } from '@/components/ui';
import { PAY_TYPE_LABELS, type PayType } from '@/domain/work';
import { validateJobDraft, type JobDraft, type JobDraftErrors } from '@/domain/workInput';
import { useTheme } from '@/theme';

interface JobFormProps {
  initial: JobDraft;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: JobDraft): void;
}

const rateLabel: Record<PayType, string> = {
  hourly: 'Hourly rate (A$)',
  day_rate: 'Day rate (A$)',
  fixed_per_job: 'Usual price per job (A$)',
};

export function JobForm({ initial, submitLabel, busy, serverError, onSubmit }: JobFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState<JobDraft>(initial);
  const [errors, setErrors] = useState<JobDraftErrors>({});
  const update = (patch: Partial<JobDraft>) => setDraft((d) => ({ ...d, ...patch }));

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <ChoiceChips
        label="Is this an employer or a client?"
        value={draft.kind}
        onChange={(kind) => update({ kind })}
        options={[
          { value: 'employer', label: 'Employer' },
          { value: 'client', label: 'Client' },
        ]}
      />
      <TextField
        label={draft.kind === 'client' ? 'Client name' : 'Employer name'}
        value={draft.name}
        onChangeText={(name) => update({ name })}
        error={errors.name}
      />
      <ChoiceChips
        label="How you're paid"
        value={draft.payType}
        onChange={(payType) => update({ payType })}
        options={(Object.keys(PAY_TYPE_LABELS) as PayType[]).map((value) => ({ value, label: PAY_TYPE_LABELS[value] }))}
      />
      <TextField
        label={rateLabel[draft.payType]}
        value={draft.baseRate}
        onChangeText={(baseRate) => update({ baseRate })}
        keyboardType="decimal-pad"
        placeholder="0.00"
        error={errors.baseRate}
        hint={draft.payType === 'hourly' ? 'Weekend, night and public holiday rates come with the income estimate.' : undefined}
      />
      <ChoiceChips
        label="Pay period"
        value={draft.payCycle}
        onChange={(payCycle) => update({ payCycle })}
        options={[
          { value: 'weekly', label: 'Weekly' },
          { value: 'fortnightly', label: 'Fortnightly' },
          { value: 'monthly', label: 'Monthly' },
        ]}
      />
      <TextField
        label="A day a pay period starts (optional)"
        value={draft.payCycleAnchor}
        onChangeText={(payCycleAnchor) => update({ payCycleAnchor })}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        error={errors.payCycleAnchor}
        hint="Leave empty for weeks from Monday, or months from the 1st."
      />
      <ColourPicker value={draft.colour} onChange={(colour) => update({ colour })} />
      {serverError ? (
        <AppText variant="caption" colour={theme.colours.danger}>
          {serverError}
        </AppText>
      ) : null}
      <Button
        label={submitLabel}
        loading={busy}
        onPress={() => {
          const found = validateJobDraft(draft);
          setErrors(found);
          if (Object.keys(found).length === 0) onSubmit(draft);
        }}
      />
    </Card>
  );
}
