import { useState } from 'react';
import { Switch, View } from 'react-native';

import { TIME_COLUMN } from '@/components/calendar/TimeRangeFields';
import { AppText, Button, Card, ChoiceChips, DateField, ErrorText, TextField, TimeField } from '@/components/ui';
import { useMoney, useWorkEntries } from '@/data/hooks';
import { currencySymbol } from '@/domain/moneySettings';
import { endsNextDay, parseDate } from '@/domain/eventInput';
import { addDays } from '@/domain/recurrence';
import { formatClock } from '@/domain/timeline';
import { earningsVary, ENTRY_KIND_LABELS, isAppWork, overlappingEntry, usualEntryKind, type Job, type WorkEntryKind } from '@/domain/work';
import { amountText, validateWorkDraft, workDraftToInput, type WorkDraft, type WorkDraftErrors } from '@/domain/workInput';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useToday } from '@/lib/useNow';
import { useRevealError } from '@/lib/revealError';
import { useTheme } from '@/theme';

function amountLabel(job: Job): string {
  if (earningsVary(job)) return 'What you earned';
  return job.payType === 'day_rate' ? 'Amount for the day' : 'Price for this job';
}

interface WorkFormProps {
  /** The entry being changed, so it isn't compared with itself. */
  entryId?: string;
  initial: WorkDraft;
  jobs: Job[];
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: WorkDraft): void;
}

export function WorkForm({ entryId, initial, jobs, submitLabel, busy, serverError, onSubmit }: WorkFormProps) {
  const theme = useTheme();
  const { currency } = useMoney();
  const [draft, setDraft] = useState<WorkDraft>(initial);
  useUnsavedGuard(draft);
  const revealError = useRevealError();
  const [errors, setErrors] = useState<WorkDraftErrors>({});
  const update = (patch: Partial<WorkDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const job = jobs.find((j) => j.id === draft.jobId);
  const today = useToday();
  const day = parseDate(draft.date) ?? today;
  const nearby = useWorkEntries(addDays(day, -1), addDays(day, 2));
  const [overlap, setOverlap] = useState<string>();

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <ChoiceChips
        label="Job or client"
        value={draft.jobId || null}
        onChange={(jobId) => {
          const next = jobs.find((j) => j.id === jobId);
          update({
            jobId,
            kind: usualEntryKind(next),
            fixedAmount: next?.payType === 'fixed_per_job' && next.baseRate ? amountText(next.baseRate) : '',
          });
        }}
        options={jobs.map((j) => ({ value: j.id, label: j.name }))}
      />
      {errors.jobId ? (
        <ErrorText>
          {errors.jobId}
        </ErrorText>
      ) : null}
      {job && isAppWork(job) ? null : (
        <ChoiceChips
          label="Kind of work"
          value={draft.kind}
          onChange={(kind) => update({ kind })}
          options={(Object.keys(ENTRY_KIND_LABELS) as WorkEntryKind[]).map((value) => ({ value, label: ENTRY_KIND_LABELS[value] }))}
        />
      )}
      <DateField
        label="Date"
        value={draft.date}
        onChange={(date) => update({ date })}
        error={errors.date}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
        <View style={TIME_COLUMN}>
          <TimeField
            label="Starts"
            value={draft.startTime}
            onChange={(startTime) => update({ startTime })}
            error={errors.startTime}
          />
        </View>
        <View style={TIME_COLUMN}>
          <TimeField
            label="Ends"
            value={draft.endTime}
            onChange={(endTime) => update({ endTime })}
            error={errors.endTime}
            hint={endsNextDay(draft.startTime, draft.endTime) ? 'Ends the next day.' : undefined}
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
          label={`${amountLabel(job)} (${currencySymbol(currency).trim()})`}
          value={draft.fixedAmount}
          onChangeText={(fixedAmount) => update({ fixedAmount })}
          keyboardType="decimal-pad"
          error={errors.fixedAmount}
          hint={earningsVary(job) ? 'What you’re paid after the app’s fees, tips included. Leave empty until you know.' : undefined}
        />
      ) : null}
      <TextField label="Notes (optional)" value={draft.notes} onChangeText={(notes) => update({ notes })} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <AppText>Worked (not just planned)</AppText>
        <Switch
          accessibilityLabel="Worked, not just planned"
          value={draft.done}
          onValueChange={(done) => update({ done })}
          trackColor={{ true: theme.colours.primaryFill, false: theme.colours.outline }}
        />
      </View>
      {overlap ? (
        <ErrorText>
          {overlap}
        </ErrorText>
      ) : null}
      {serverError ? (
        <ErrorText>
          {serverError}
        </ErrorText>
      ) : null}
      <Button
        label={submitLabel}
        loading={busy || nearby.isLoading}
        onPress={() => {
          const found = validateWorkDraft(draft);
          setErrors(found);
          setOverlap(undefined);
          if (Object.keys(found).length > 0) {
            revealError();
            return;
          }
          const clash = overlappingEntry(workDraftToInput(draft), job, nearby.data ?? [], entryId);
          if (clash) {
            const times = `${formatClock(new Date(clash.startsAt))} to ${formatClock(new Date(clash.endsAt))}`;
            setOverlap(`You already have ${times} logged for ${job?.name ?? 'this job'}. Change these times or that entry.`);
            return;
          }
          onSubmit(draft);
        }}
      />
    </Card>
  );
}
