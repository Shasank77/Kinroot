import { useState } from 'react';

import { NO_REMINDER_EDITS, PlanReminderPicker, reminderHasError, reminderSummary, usePlanReminder, type PlanReminderChoice } from '@/components/reminders/ReminderPicker';
import { AppText, Button, Card, ChoiceChips, DateField, Disclosure, ErrorText, MemberChips, StickyFooter, SwitchRow, SymbolView, TextField, TimeField } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import type { Member } from '@/data/types';
import type { FormSource } from '@/domain/editing';
import { parseDate } from '@/domain/eventInput';
import type { ReminderSetting, ReminderTarget } from '@/domain/reminders';
import { readTaskText } from '@/domain/taskText';
import { assignableMembers, draftToTask, noSignInNote, validateTaskDraft, withPrivate, withTaskText, type DueChoice, type TaskDraft, type TaskDraftErrors } from '@/domain/tasks';
import { formatTime } from '@/domain/time';
import { formatDayInSentence } from '@/domain/timeline';
import { useDraft } from '@/lib/draft';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useRevealError } from '@/lib/revealError';
import { useTheme } from '@/theme';

interface TaskFormProps {
  /** True when making a new one. */
  isNew?: boolean;
  initial: TaskDraft;
  /** When the plan was last changed, for one that exists. */
  version?: string;
  /** The plan itself, for the person's own reminder. Leave out for a new one. */
  target?: ReminderTarget;
  members: Member[];
  /** False when the task can only be for the person making it. */
  canAssign: boolean;
  /** The person who may keep this task to themselves. Left out when they can't. */
  privateFor?: string;
  /** What was chosen before, for everyone on it. */
  savedReminder?: ReminderSetting | null;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: TaskDraft, reminder: PlanReminderChoice, source: FormSource<TaskDraft>): void;
}

export function TaskForm({ isNew, initial, version, target, savedReminder, members, canAssign, privateFor, submitLabel, busy, serverError, onSubmit }: TaskFormProps) {
  const theme = useTheme();
  const { draft, setDraft, source } = useDraft<TaskDraft>(initial, version);
  const revealError = useRevealError();
  const [errors, setErrors] = useState<TaskDraftErrors>({});
  const update = (patch: Partial<TaskDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const reminder = usePlanReminder({
    isNew,
    target,
    saved: savedReminder,
    repeats: false,
    mine: (meId) => draft.memberIds.includes(meId),
  });
  useUnsavedGuard([draft, reminder.edits], [source.values, NO_REMINDER_EDITS]);
  // Offered, not done for them, because "Buy the Friday paper" isn't about Friday.
  const now = new Date();
  const typed = readTaskText(draft.title, now);
  const typedAlready = !!typed && draftToTask(draft, now).dueOn === typed.date && draftToTask(draft, now).dueTime === typed.time;
  const typedDay = typed ? parseDate(typed.date) : null;
  const typedWhen = typedDay ? `${formatDayInSentence(typedDay, now)}${typed?.time ? ` at ${formatTime(typed.time)}` : ''}` : '';
  const hasTime = draft.due !== 'any' && !!draft.time.trim();
  const note = noSignInNote(members, draft.memberIds);

  return (
    <Card style={{ gap: theme.spacing.lg }}>
      <TextField
        label="Task"
        value={draft.title}
        onChangeText={(title) => update({ title })}
        placeholder={isNew ? 'Bins out Tuesday 7 pm' : 'Pick up the cake'}
        error={errors.title}
      />
      {typed && !typedAlready ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setDraft((d) => withTaskText(d, typed, now))}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: theme.spacing.sm,
            minHeight: 44,
            paddingHorizontal: theme.spacing.md,
            borderRadius: theme.radii.md,
            backgroundColor: theme.colours.primarySoft,
          }}>
          <SymbolView name={{ ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }} tintColor={theme.colours.primary} size={20} />
          <AppText colour={theme.colours.primary} style={{ flex: 1 }}>
            Set it for {typedWhen}
          </AppText>
        </Pressable>
      ) : null}
      {canAssign && !draft.isPrivate ? (
        <MemberChips
          label="Who is it for? Pick one or more."
          members={assignableMembers(members)}
          selected={draft.memberIds}
          onChange={(memberIds) => update({ memberIds })}
        />
      ) : null}
      {errors.memberIds ? <ErrorText>{errors.memberIds}</ErrorText> : null}
      {canAssign && !draft.isPrivate && note ? <AppText variant="caption" muted>{note}</AppText> : null}
      {privateFor ? (
        <SwitchRow
          label="Only me"
          accessibilityLabel="Only me, nobody else sees this task"
          hint={draft.isPrivate ? 'Nobody else in the household sees this task.' : 'Keep this task out of the family’s list.'}
          value={draft.isPrivate}
          onChange={(isPrivate) => setDraft((d) => withPrivate(d, isPrivate, privateFor))}
        />
      ) : null}
      <ChoiceChips<DueChoice>
        label="When"
        value={draft.due}
        onChange={(due) => update({ due })}
        options={[
          { value: 'today', label: 'Today' },
          { value: 'tomorrow', label: 'Tomorrow' },
          { value: 'date', label: 'Pick a date' },
          { value: 'any', label: 'Any time' },
        ]}
      />
      {draft.due === 'date' ? (
        <DateField
          label="Date"
          value={draft.date}
          onChange={(date) => update({ date })}
          error={errors.date}
        />
      ) : null}
      {draft.due !== 'any' ? (
        <TimeField
          label="Time (optional)"
          optional
          value={draft.time}
          onChange={(time) => update({ time })}
          error={errors.time}
        />
      ) : null}
      <Disclosure
        label="More options"
        summary={[hasTime ? reminderSummary(reminder) : 'Reminder', draft.notes.trim() ? 'Notes added' : 'Notes'].join(' · ')}
        forceOpen={hasTime && reminderHasError(reminder)}>
        {hasTime ? (
          <PlanReminderPicker state={reminder} />
        ) : (
          <AppText variant="caption" muted>
            {draft.due === 'any' ? 'Pick a day and time to set a reminder.' : 'Add a time to set a reminder.'} The task shows in the brief either way.
          </AppText>
        )}
        <TextField label="Notes (optional)" value={draft.notes} onChangeText={(notes) => update({ notes })} maxLength={1000} placeholder="Anything they need to know" />
      </Disclosure>
      <StickyFooter>
        {serverError ? <ErrorText>{serverError}</ErrorText> : null}
        <Button
          label={isNew && draft.isPrivate ? 'Add task' : submitLabel}
          loading={busy}
          onPress={() => {
            const found = validateTaskDraft(draft);
            setErrors(found);
            const reminderOk = !hasTime || reminder.check();
            if (reminderOk && Object.keys(found).length === 0) onSubmit(draft, reminder.take(hasTime), source);
            else revealError();
          }}
        />
      </StickyFooter>
    </Card>
  );
}
