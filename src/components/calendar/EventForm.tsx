import { useState } from 'react';

import { ClashNote } from '@/components/calendar/ClashNote';
import { StepsField } from '@/components/calendar/StepsField';
import { TimeRangeFields } from '@/components/calendar/TimeRangeFields';
import { NO_REMINDER_EDITS, PlanReminderPicker, reminderHasError, reminderSummary, usePlanReminder, type PlanReminderChoice } from '@/components/reminders/ReminderPicker';
import { AppText, Button, Card, ChoiceChips, DateField, Disclosure, ErrorText, MemberChips, StickyFooter, SwitchRow, TextField } from '@/components/ui';
import { draftTime, validateEventDraft, withType, type EventDraft, type EventDraftErrors, type RepeatChoice } from '@/domain/eventInput';
import type { FormSource } from '@/domain/editing';
import type { ReminderSetting, ReminderTarget } from '@/domain/reminders';
import { isMine, type EventType } from '@/domain/timeline';
import { useDraft } from '@/lib/draft';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useRevealError } from '@/lib/revealError';
import { useTheme } from '@/theme';

interface EventFormProps {
  /** True when making a new one. */
  isNew?: boolean;
  initial: EventDraft;
  /** When the plan was last changed, for one that exists. */
  version?: string;
  /** The plan itself, for the person's own reminder. Leave out for a new one. */
  target?: ReminderTarget;
  members: { id: string; name: string; colour: string }[];
  /** What was chosen before, for everyone on it. */
  savedReminder?: ReminderSetting | null;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: EventDraft, reminder: PlanReminderChoice, source: FormSource<EventDraft>): void;
}

const TYPES: { value: EventType; label: string }[] = [
  { value: 'event', label: 'Event' },
  { value: 'school', label: 'School or daycare' },
  { value: 'gathering', label: 'Gathering' },
  { value: 'birthday', label: 'Birthday' },
];

const REPEATS: { value: RepeatChoice; label: string }[] = [
  { value: 'none', label: 'Once' },
  { value: 'daily', label: 'Daily' },
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
];

export function EventForm({ isNew, initial, version, target, savedReminder, members, submitLabel, busy, serverError, onSubmit }: EventFormProps) {
  const theme = useTheme();
  const { draft, setDraft, source } = useDraft<EventDraft>(initial, version);
  /** What the form said before Birthday was picked, to go back to. */
  const [beforeBirthday, setBeforeBirthday] = useState<EventDraft>();
  const revealError = useRevealError();
  const [errors, setErrors] = useState<EventDraftErrors>({});
  const update = (patch: Partial<EventDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const reminder = usePlanReminder({
    isNew,
    target,
    saved: savedReminder,
    repeats: draft.repeat !== 'none',
    mine: (meId) => isMine({ kind: 'event', memberIds: draft.memberIds }, meId),
  });
  useUnsavedGuard([draft, reminder.edits], [source.values, NO_REMINDER_EDITS]);

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <TextField label="Title" value={draft.title} onChangeText={(title) => update({ title })} error={errors.title} />
      {draft.type === 'birthday' && !draft.place ? null : (
        <TextField label="Place (optional)" value={draft.place} onChangeText={(place) => update({ place })} maxLength={200} placeholder="12 High Street" />
      )}
      <ChoiceChips
        label="Kind"
        value={draft.type}
        onChange={(type) => {
          if (type === 'birthday' && draft.type !== 'birthday') setBeforeBirthday(draft);
          setDraft((d) => withType(d, type, beforeBirthday));
        }}
        options={TYPES}
      />
      <DateField
        label="Date"
        value={draft.date}
        onChange={(date) => update({ date })}
        error={errors.date}
      />
      <SwitchRow label="All day" value={draft.allDay} onChange={(allDay) => update({ allDay })} />
      {draft.allDay ? null : (
        <TimeRangeFields startTime={draft.startTime} endTime={draft.endTime} errors={errors} onChange={update} />
      )}
      <MemberChips
        label="Who is it for? Pick nobody for the whole household."
        members={members}
        selected={draft.memberIds}
        onChange={(memberIds) => update({ memberIds })}
      />
      {draft.allDay ? null : (
        <ClashNote
          time={draftTime(draft)}
          memberIds={draft.memberIds.length ? draft.memberIds : members.map((m) => m.id)}
          isOwn={(item) => !!target && 'eventId' in target && item.eventId === target.eventId}
        />
      )}
      {draft.type === 'birthday' && draft.steps.length === 0 ? null : <StepsField steps={draft.steps} onChange={(steps) => update({ steps })} />}
      <Disclosure
        label="More options"
        summary={[REPEATS.find((r) => r.value === draft.repeat)?.label, draft.allDay ? null : reminderSummary(reminder)].filter(Boolean).join(' · ')}
        forceOpen={!draft.allDay && reminderHasError(reminder)}>
        <ChoiceChips label="Repeats" value={draft.repeat} onChange={(repeat) => update({ repeat })} options={REPEATS} />
        {/* Coming up on the Family page lists only birthdays and yearly events. */}
        {draft.type === 'birthday' || draft.repeat === 'yearly' ? (
          <ChoiceChips
            label="Highlight in Coming up"
            value={String(draft.remindDaysBefore)}
            onChange={(value) => update({ remindDaysBefore: Number(value) })}
            options={[
              { value: '0', label: 'On the day' },
              { value: '1', label: 'A day before' },
              { value: '7', label: 'A week before' },
            ]}
          />
        ) : null}
        {draft.allDay ? (
          <AppText variant="caption" muted>
            All-day plans show in your brief. Add a start time to get a reminder.
          </AppText>
        ) : (
          <PlanReminderPicker state={reminder} />
        )}
      </Disclosure>
      <StickyFooter>
        {serverError ? (
          <ErrorText>
            {serverError}
          </ErrorText>
        ) : null}
        <Button
          label={submitLabel}
          loading={busy}
          onPress={() => {
            const found = validateEventDraft(draft);
            setErrors(found);
            const reminderOk = draft.allDay || reminder.check();
            if (reminderOk && Object.keys(found).length === 0) onSubmit(draft, reminder.take(!draft.allDay), source);
            else revealError();
          }}
        />
      </StickyFooter>
    </Card>
  );
}
