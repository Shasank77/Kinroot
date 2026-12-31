import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';

import { ClashNote } from '@/components/calendar/ClashNote';
import { TIME_COLUMN } from '@/components/calendar/TimeRangeFields';
import { Button, Card, ChoiceChips, DateField, ErrorText, StickyFooter, SwitchRow, TextField, TimeField } from '@/components/ui';
import { ShiftPreview } from '@/components/work/ShiftPreview';
import { useMoney, useMyHousehold, useWorkEntries } from '@/data/hooks';
import { currencySymbol } from '@/domain/moneySettings';
import { endsNextDay, parseDate } from '@/domain/eventInput';
import { addDays } from '@/domain/recurrence';
import { formatClock } from '@/domain/timeline';
import { earningsVary, ENTRY_KIND_LABELS, isAppWork, overlappingEntry, usualEntryKind, type Job, type WorkEntry, type WorkEntryKind } from '@/domain/work';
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
  /** The times and break last used at a job. Only for new work. */
  timesFor?(jobId: string): Partial<WorkDraft> | null;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: WorkDraft): void;
}

export function WorkForm({ entryId, initial, jobs, timesFor, submitLabel, busy, serverError, onSubmit }: WorkFormProps) {
  const theme = useTheme();
  const { currency } = useMoney();
  const [draft, setDraft] = useState<WorkDraft>(initial);
  /** The times the form filled in, to tell them from ones the person chose. */
  const [suggested, setSuggested] = useState(initial);
  useUnsavedGuard(draft);
  const revealError = useRevealError();
  const [errors, setErrors] = useState<WorkDraftErrors>({});
  const update = (patch: Partial<WorkDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const job = jobs.find((j) => j.id === draft.jobId);
  const today = useToday();
  const day = parseDate(draft.date) ?? today;
  const nearby = useWorkEntries(addDays(day, -1), addDays(day, 2));
  const [overlap, setOverlap] = useState<string>();
  const me = useMyHousehold().data?.me;
  const own = nearby.data?.find((e) => e.id === entryId);
  const others = useMemo(() => (nearby.data ?? []).filter((e) => e.id !== entryId), [nearby.data, entryId]);
  // What would be saved, once the form has nothing wrong in it.
  const input = useMemo(() => (Object.keys(validateWorkDraft(draft)).length ? null : workDraftToInput(draft)), [draft]);

  const submit = (entries: WorkEntry[]) => {
    const found = validateWorkDraft(draft);
    setErrors(found);
    setOverlap(undefined);
    if (Object.keys(found).length > 0) {
      revealError();
      return;
    }
    const clash = overlappingEntry(workDraftToInput(draft), job, entries, entryId);
    if (clash) {
      const times = `${formatClock(new Date(clash.startsAt))} to ${formatClock(new Date(clash.endsAt))}`;
      setOverlap(`You already have ${times} logged for ${job?.name ?? 'this job'}. Change these times or that entry.`);
      return;
    }
    onSubmit(draft);
  };
  const [waiting, setWaiting] = useState(false);
  const latestDraft = useRef(draft);
  useEffect(() => {
    latestDraft.current = draft;
  });
  const taps = useRef(0);
  const onPress = async () => {
    const tap = ++taps.current;
    if (!nearby.isLoading) return submit(nearby.data ?? []);
    // Another date loads the work around it. Only a tap before that is done has to wait for it.
    setWaiting(true);
    const { data } = await nearby.refetch({ cancelRefetch: false });
    setWaiting(false);
    // Something changed meanwhile, so it takes another tap.
    if (taps.current === tap && latestDraft.current === draft) submit(data ?? []);
  };

  return (
    <Card style={{ gap: theme.spacing.lg }}>
      <ChoiceChips
        label="Job or client"
        value={draft.jobId || null}
        onChange={(jobId) => {
          const next = jobs.find((j) => j.id === jobId);
          // Times the person set themselves stay.
          const untouched = [draft.startTime, draft.endTime, draft.breakMinutes].join() === [suggested.startTime, suggested.endTime, suggested.breakMinutes].join();
          const times = timesFor && untouched ? timesFor(jobId) : null;
          if (times) setSuggested((s) => ({ ...s, ...times }));
          update({
            jobId,
            ...times,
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
      {/* A shift that is off isn't worked, so it has no pay to work out and nothing to clash with. */}
      {input && job?.payType === 'hourly' && !own?.off ? <ShiftPreview input={input} job={job} others={others} /> : null}
      {me && !own?.off ? (
        <ClashNote
          time={input ? { start: new Date(input.startsAt), end: new Date(input.endsAt) } : null}
          memberIds={[me.id]}
          isOwn={(item) => item.kind === 'work' && item.memberIds.includes(me.id) && item.start.getTime() === new Date(own?.startsAt ?? 0).getTime()}
        />
      ) : null}
      <TextField label="Notes (optional)" value={draft.notes} onChangeText={(notes) => update({ notes })} />
      <SwitchRow
        label="Worked (not just planned)"
        accessibilityLabel="Worked, not just planned"
        value={draft.done}
        onChange={(done) => update({ done })}
      />
      <StickyFooter>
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
          loading={busy || (waiting && nearby.isLoading)}
          onPress={onPress}
        />
      </StickyFooter>
    </Card>
  );
}
