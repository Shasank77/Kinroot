import { useState } from 'react';
import { Switch, View } from 'react-native';

import { AppText, Button, Card, ChoiceChips, TextField } from '@/components/ui';
import { useMoney } from '@/data/hooks';
import { currencySymbol } from '@/domain/moneySettings';
import { ENTRY_KIND_LABELS, type Job, type WorkEntryKind } from '@/domain/work';
import { validateWorkDraft, type WorkDraft, type WorkDraftErrors } from '@/domain/workInput';
import { useTheme } from '@/theme';

interface WorkFormProps {
  initial: WorkDraft;
  jobs: Job[];
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: WorkDraft): void;
}

export function WorkForm({ initial, jobs, submitLabel, busy, serverError, onSubmit }: WorkFormProps) {
  const theme = useTheme();
  const { currency } = useMoney();
  const [draft, setDraft] = useState<WorkDraft>(initial);
  const [errors, setErrors] = useState<WorkDraftErrors>({});
  const update = (patch: Partial<WorkDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const job = jobs.find((j) => j.id === draft.jobId);

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <ChoiceChips
        label="Job or client"
        value={draft.jobId || null}
        onChange={(jobId) => {
          const next = jobs.find((j) => j.id === jobId);
          update({
            jobId,
            kind: next?.kind === 'client' ? 'client_hours' : 'shift',
            fixedAmount: next?.payType === 'fixed_per_job' && next.baseRate ? String(next.baseRate) : '',
          });
        }}
        options={jobs.map((j) => ({ value: j.id, label: j.name }))}
      />
      {errors.jobId ? (
        <AppText variant="caption" colour={theme.colours.danger}>
          {errors.jobId}
        </AppText>
      ) : null}
      <ChoiceChips
        label="Kind of work"
        value={draft.kind}
        onChange={(kind) => update({ kind })}
        options={(Object.keys(ENTRY_KIND_LABELS) as WorkEntryKind[]).map((value) => ({ value, label: ENTRY_KIND_LABELS[value] }))}
      />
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
            placeholder="07:00"
            keyboardType="numbers-and-punctuation"
            error={errors.startTime}
          />
        </View>
        <View style={{ flex: 1 }}>
          <TextField
            label="Ends"
            value={draft.endTime}
            onChangeText={(endTime) => update({ endTime })}
            placeholder="15:30"
            keyboardType="numbers-and-punctuation"
            error={errors.endTime}
            hint="Earlier than the start means the next day."
          />
        </View>
      </View>
      <TextField
        label="Unpaid break (minutes)"
        value={draft.breakMinutes}
        onChangeText={(breakMinutes) => update({ breakMinutes: breakMinutes.replace(/\D/g, '') })}
        keyboardType="number-pad"
        error={errors.breakMinutes}
      />
      {job && job.payType !== 'hourly' ? (
        <TextField
          label={`${job.payType === 'day_rate' ? 'Amount for the day' : 'Price for this job'} (${currencySymbol(currency).trim()})`}
          value={draft.fixedAmount}
          onChangeText={(fixedAmount) => update({ fixedAmount })}
          keyboardType="decimal-pad"
          error={errors.fixedAmount}
        />
      ) : null}
      <TextField label="Notes (optional)" value={draft.notes} onChangeText={(notes) => update({ notes })} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <AppText>Worked (not just planned)</AppText>
        <Switch
          accessibilityLabel="Worked, not just planned"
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
          const found = validateWorkDraft(draft);
          setErrors(found);
          if (Object.keys(found).length === 0) onSubmit(draft);
        }}
      />
    </Card>
  );
}
