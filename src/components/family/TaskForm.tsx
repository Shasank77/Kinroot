import { useState } from 'react';

import { PlanReminderPicker, usePlanReminder, type PlanReminderChoice } from '@/components/reminders/ReminderPicker';
import { AppText, Button, Card, ChoiceChips, MemberChips, TextField } from '@/components/ui';
import type { Member } from '@/data/types';
import type { ReminderSetting } from '@/domain/reminders';
import { assignableMembers, noSignInNote, validateTaskDraft, type DueChoice, type TaskDraft, type TaskDraftErrors } from '@/domain/tasks';
import { useTheme } from '@/theme';

interface TaskFormProps {
  /** True when making a new one. */
  isNew?: boolean;
  initial: TaskDraft;
  members: Member[];
  /** False when the task can only be for the person making it. */
  canAssign: boolean;
  /** What was chosen before, for everyone on it. */
  savedReminder?: ReminderSetting | null;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: TaskDraft, reminder: PlanReminderChoice): void;
}

export function TaskForm({ isNew, initial, savedReminder, members, canAssign, submitLabel, busy, serverError, onSubmit }: TaskFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState<TaskDraft>(initial);
  const [errors, setErrors] = useState<TaskDraftErrors>({});
  const update = (patch: Partial<TaskDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const reminder = usePlanReminder({
    isNew,
    saved: savedReminder,
    repeats: false,
    mine: (meId) => draft.memberIds.includes(meId),
  });
  const hasTime = draft.due !== 'any' && !!draft.time.trim();
  const note = noSignInNote(members, draft.memberIds);

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <TextField label="Task" value={draft.title} onChangeText={(title) => update({ title })} placeholder="Pick up the cake" error={errors.title} />
      {canAssign ? (
        <MemberChips
          label="Who is it for? Pick one or more."
          members={assignableMembers(members)}
          selected={draft.memberIds}
          onChange={(memberIds) => update({ memberIds })}
        />
      ) : null}
      {errors.memberIds ? <AppText variant="caption" colour={theme.colours.danger}>{errors.memberIds}</AppText> : null}
      {canAssign && note ? <AppText variant="caption" muted>{note}</AppText> : null}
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
        <TextField
          label="Date"
          value={draft.date}
          onChangeText={(date) => update({ date })}
          placeholder="YYYY-MM-DD"
          keyboardType="numbers-and-punctuation"
          error={errors.date}
        />
      ) : null}
      {draft.due !== 'any' ? (
        <TextField
          label="Time (optional)"
          value={draft.time}
          onChangeText={(time) => update({ time })}
          placeholder="5:00 pm"
          error={errors.time}
        />
      ) : null}
      {hasTime ? (
        <PlanReminderPicker state={reminder} />
      ) : (
        <AppText variant="caption" muted>
          {draft.due === 'any' ? 'Pick a day and time to set a reminder.' : 'Add a time to set a reminder.'} The task shows in the brief either way.
        </AppText>
      )}
      <TextField label="Notes (optional)" value={draft.notes} onChangeText={(notes) => update({ notes })} maxLength={1000} placeholder="Order is under Sam" />
      {serverError ? <AppText variant="caption" colour={theme.colours.danger}>{serverError}</AppText> : null}
      <Button
        label={submitLabel}
        loading={busy}
        onPress={() => {
          const found = validateTaskDraft(draft);
          setErrors(found);
          const reminderOk = !hasTime || reminder.check();
          if (reminderOk && Object.keys(found).length === 0) onSubmit(draft, reminder.take(hasTime));
        }}
      />
    </Card>
  );
}
