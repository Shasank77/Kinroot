import { useState } from 'react';

import { ClashNote } from '@/components/calendar/ClashNote';
import { StepsField } from '@/components/calendar/StepsField';
import { TimeRangeFields } from '@/components/calendar/TimeRangeFields';
import { NO_REMINDER_EDITS, PlanReminderPicker, reminderHasError, reminderSummary, usePlanReminder, type PlanReminderChoice } from '@/components/reminders/ReminderPicker';
import { Button, Card, ChoiceChips, DateField, Disclosure, ErrorText, MemberChips, StickyFooter, TextField } from '@/components/ui';
import type { Member } from '@/data/types';
import { validateActivityDraft, type ActivityDraft, type ActivityDraftErrors } from '@/domain/activityInput';
import { draftTime, type RepeatChoice } from '@/domain/eventInput';
import type { FormSource } from '@/domain/editing';
import type { ReminderSetting, ReminderTarget } from '@/domain/reminders';
import { useDraft } from '@/lib/draft';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useRevealError } from '@/lib/revealError';
import { useTheme } from '@/theme';

interface ActivityFormProps {
  /** True when making a new one. */
  isNew?: boolean;
  initial: ActivityDraft;
  /** When the plan was last changed, for one that exists. */
  version?: string;
  /** The plan itself, for the person's own reminder. Leave out for a new one. */
  target?: ReminderTarget;
  members: Member[];
  /** What was chosen before, for everyone on it. */
  savedReminder?: ReminderSetting | null;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: ActivityDraft, reminder: PlanReminderChoice, source: FormSource<ActivityDraft>): void;
}

const REPEATS: { value: RepeatChoice; label: string }[] = [
  { value: 'none', label: 'Once' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'daily', label: 'Daily' },
];

export function ActivityForm({ isNew, initial, version, target, savedReminder, members, submitLabel, busy, serverError, onSubmit }: ActivityFormProps) {
  const theme = useTheme();
  const { draft, setDraft, source } = useDraft<ActivityDraft>(initial, version);
  const revealError = useRevealError();
  const [errors, setErrors] = useState<ActivityDraftErrors>({});
  const update = (patch: Partial<ActivityDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const reminder = usePlanReminder({
    isNew,
    target,
    saved: savedReminder,
    repeats: draft.repeat !== 'none',
    mine: (meId) => draft.memberId === meId || draft.helperMemberId === meId,
  });
  useUnsavedGuard([draft, reminder.edits], [source.values, NO_REMINDER_EDITS]);
  const helpers = members.filter((m) => (m.kind === 'adult' || m.kind === 'teen') && m.id !== draft.memberId);

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <MemberChips
        label="Who is it for?"
        members={members}
        selected={draft.memberId ? [draft.memberId] : []}
        mode="single"
        onChange={([memberId]) => update({ memberId: memberId ?? '', helperMemberId: draft.helperMemberId === memberId ? null : draft.helperMemberId })}
      />
      {errors.memberId ? <ErrorText>{errors.memberId}</ErrorText> : null}
      <TextField label="Activity" value={draft.title} onChangeText={(title) => update({ title })} maxLength={120} placeholder="Swimming lesson" error={errors.title} />
      <TextField label="Place (optional)" value={draft.place} onChangeText={(place) => update({ place })} maxLength={200} placeholder="Riverside Pool" />
      <DateField
        label="First date"
        value={draft.date}
        onChange={(date) => update({ date })}
        error={errors.date}
      />
      <TimeRangeFields startTime={draft.startTime} endTime={draft.endTime} errors={errors} onChange={update} />
      <MemberChips
        label="Who helps?"
        members={helpers}
        selected={draft.helperMemberId ? [draft.helperMemberId] : []}
        mode="single"
        onChange={([helperMemberId]) => update({ helperMemberId: helperMemberId ?? null })}
      />
      <ClashNote
        time={draftTime(draft)}
        memberIds={[draft.memberId, draft.helperMemberId].filter((id) => !!id) as string[]}
        isOwn={(item) => !!target && 'activityId' in target && item.activityId === target.activityId}
      />
      <StepsField steps={draft.steps} onChange={(steps) => update({ steps })} />
      <Disclosure
        label="More options"
        summary={[REPEATS.find((r) => r.value === draft.repeat)?.label, reminderSummary(reminder), draft.notes.trim() ? 'Notes added' : null].filter(Boolean).join(' · ')}
        forceOpen={reminderHasError(reminder)}>
        <ChoiceChips<RepeatChoice>
          label="Repeats"
          value={draft.repeat}
          onChange={(repeat) => update({ repeat })}
          options={REPEATS}
        />
        <TextField label="Notes (optional)" value={draft.notes} onChangeText={(notes) => update({ notes })} placeholder="Bring goggles" />
        <PlanReminderPicker state={reminder} />
      </Disclosure>
      <StickyFooter>
        {serverError ? <ErrorText>{serverError}</ErrorText> : null}
        <Button
          label={submitLabel}
          loading={busy}
          onPress={() => {
            const found = validateActivityDraft(draft);
            setErrors(found);
            const reminderOk = reminder.check();
            if (reminderOk && Object.keys(found).length === 0) onSubmit(draft, reminder.take(), source);
            else revealError();
          }}
        />
      </StickyFooter>
    </Card>
  );
}
