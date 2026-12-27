import { useState } from 'react';

import { AppText, Button, Card, ChoiceChips, DateField, ErrorText, StickyFooter, TextField } from '@/components/ui';
import { useWorkEntries } from '@/data/hooks';
import { parseDate } from '@/domain/eventInput';
import { addDays } from '@/domain/recurrence';
import { moveFirstDay, TIME_OFF_LABELS, validateTimeOff, type TimeOffDraft, type TimeOffErrors, type TimeOffKind } from '@/domain/timeOff';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useRevealError } from '@/lib/revealError';
import { useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

interface TimeOffFormProps {
  /** The time off being changed. */
  id?: string;
  initial: TimeOffDraft;
  /** For people with an employer, who may get paid leave. */
  asksPaid: boolean;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: TimeOffDraft): void;
}

export function TimeOffForm({ id, initial, asksPaid, submitLabel, busy, serverError, onSubmit }: TimeOffFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState(initial);
  useUnsavedGuard(draft);
  const revealError = useRevealError();
  const [errors, setErrors] = useState<TimeOffErrors>({});
  const update = (patch: Partial<TimeOffDraft>) => setDraft((d) => ({ ...d, ...patch }));

  const today = useToday();
  const first = parseDate(draft.startsOn) ?? today;
  const last = parseDate(draft.endsOn) ?? first;
  const work = useWorkEntries(first, addDays(last < first ? first : last, 1)).data;
  const shifts = work?.filter((w) => new Date(w.startsAt) >= first && w.status === 'planned' && (!w.off || (!!id && w.timeOffId === id))).length;

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <ChoiceChips
        label="What is it?"
        value={draft.kind}
        onChange={(kind) => update({ kind })}
        options={(Object.keys(TIME_OFF_LABELS) as TimeOffKind[]).map((value) => ({ value, label: TIME_OFF_LABELS[value] }))}
      />
      <DateField label="First day off" value={draft.startsOn} onChange={(startsOn) => setDraft((d) => moveFirstDay(d, startsOn))} error={errors.startsOn} />
      <DateField label="Last day off" value={draft.endsOn} onChange={(endsOn) => update({ endsOn })} error={errors.endsOn} />
      {shifts !== undefined ? (
        <AppText variant="caption" muted>
          {shifts === 0
            ? 'You have no planned work on these days.'
            : `${shifts === 1 ? '1 planned work entry comes' : `${shifts} planned work entries come`} off these days. If you cancel the time off, ${shifts === 1 ? 'it comes' : 'they come'} back.`}
        </AppText>
      ) : null}
      <TextField
        label="What for? (optional)"
        value={draft.title}
        onChangeText={(title) => update({ title })}
        maxLength={80}
        placeholder={draft.kind === 'holiday' ? 'e.g. Bali' : 'e.g. Moving house'}
        hint="Family members who can see your work times or the calendar see this and the dates."
      />
      {asksPaid ? (
        <>
          <ChoiceChips
            label="Is it paid leave?"
            value={draft.paid === null ? null : draft.paid ? 'paid' : 'unpaid'}
            onChange={(paid) => {
              update({ paid: paid === 'paid' });
              setErrors((e) => ({ ...e, paid: undefined }));
            }}
            options={[
              { value: 'paid', label: 'Paid' },
              { value: 'unpaid', label: 'Not paid' },
            ]}
          />
          {errors.paid ? <ErrorText>{errors.paid}</ErrorText> : null}
          <AppText variant="caption" muted>
            Only you see this. Paid leave counts in your income estimate at the base rate of each job with an employer.
          </AppText>
        </>
      ) : null}
      <StickyFooter>
        {serverError ? <ErrorText>{serverError}</ErrorText> : null}
        <Button
          label={submitLabel}
          loading={busy}
          onPress={() => {
            const found = validateTimeOff(draft, asksPaid);
            setErrors(found);
            if (Object.keys(found).length > 0) revealError();
            else onSubmit(draft);
          }}
        />
      </StickyFooter>
    </Card>
  );
}
