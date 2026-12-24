import { useState } from 'react';
import { Switch, View } from 'react-native';

import { PlanReminderPicker, usePlanReminder, type PlanReminderChoice } from '@/components/reminders/ReminderPicker';
import { AppText, Button, Card, ChoiceChips, MemberChips, TextField } from '@/components/ui';
import { validateEventDraft, type EventDraft, type EventDraftErrors, type RepeatChoice } from '@/domain/eventInput';
import type { ReminderSetting } from '@/domain/reminders';
import { isMine, type EventType } from '@/domain/timeline';
import { useTheme } from '@/theme';

interface EventFormProps {
  /** True when making a new one. */
  isNew?: boolean;
  initial: EventDraft;
  members: { id: string; name: string; colour: string }[];
  /** What was chosen before, for everyone on it. */
  savedReminder?: ReminderSetting | null;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: EventDraft, reminder: PlanReminderChoice): void;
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

export function EventForm({ isNew, initial, savedReminder, members, submitLabel, busy, serverError, onSubmit }: EventFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState<EventDraft>(initial);
  const [errors, setErrors] = useState<EventDraftErrors>({});
  const update = (patch: Partial<EventDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const reminder = usePlanReminder({
    isNew,
    saved: savedReminder,
    repeats: draft.repeat !== 'none',
    mine: (meId) => isMine({ kind: 'event', memberIds: draft.memberIds }, meId),
  });

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <TextField label="Title" value={draft.title} onChangeText={(title) => update({ title })} error={errors.title} />
      <ChoiceChips
        label="Kind"
        value={draft.type}
        onChange={(type) =>
          update(type === 'birthday' ? { type, allDay: true, repeat: 'yearly', remindDaysBefore: 7 } : { type })
        }
        options={TYPES}
      />
      <TextField
        label="Date"
        value={draft.date}
        onChangeText={(date) => update({ date })}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        error={errors.date}
      />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 44 }}>
        <AppText>All day</AppText>
        <Switch
          accessibilityLabel="All day"
          value={draft.allDay}
          onValueChange={(allDay) => update({ allDay })}
          trackColor={{ true: theme.colours.primary, false: theme.colours.border }}
        />
      </View>
      {draft.allDay ? null : (
        <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
          <View style={{ flex: 1 }}>
            <TextField
              label="Starts"
              value={draft.startTime}
              onChangeText={(startTime) => update({ startTime })}
              placeholder="16:30"
              keyboardType="numbers-and-punctuation"
              error={errors.startTime}
            />
          </View>
          <View style={{ flex: 1 }}>
            <TextField
              label="Ends (optional)"
              value={draft.endTime}
              onChangeText={(endTime) => update({ endTime })}
              placeholder="17:30"
              keyboardType="numbers-and-punctuation"
              error={errors.endTime}
              hint="Earlier than the start means the next day."
            />
          </View>
        </View>
      )}
      <ChoiceChips label="Repeats" value={draft.repeat} onChange={(repeat) => update({ repeat })} options={REPEATS} />
      <MemberChips
        label="Who is it for?"
        members={members}
        selected={draft.memberIds}
        onChange={(memberIds) => update({ memberIds })}
      />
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
      {draft.allDay ? (
        <AppText variant="caption" muted>
          All-day plans show in your brief. Add a start time to get a reminder.
        </AppText>
      ) : (
        <PlanReminderPicker state={reminder} />
      )}
      {serverError ? (
        <AppText variant="caption" colour={theme.colours.danger}>
          {serverError}
        </AppText>
      ) : null}
      <Button
        label={submitLabel}
        loading={busy}
        onPress={() => {
          const found = validateEventDraft(draft);
          setErrors(found);
          const reminderOk = draft.allDay || reminder.check();
          if (reminderOk && Object.keys(found).length === 0) onSubmit(draft, reminder.take(!draft.allDay));
        }}
      />
    </Card>
  );
}
