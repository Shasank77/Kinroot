import { useState } from 'react';
import { View } from 'react-native';

import { PlanReminderPicker, usePlanReminder, type PlanReminderChoice } from '@/components/reminders/ReminderPicker';
import { AppText, Button, Card, ChoiceChips, MemberChips, TextField } from '@/components/ui';
import type { Member } from '@/data/types';
import { validateActivityDraft, type ActivityDraft, type ActivityDraftErrors } from '@/domain/activityInput';
import type { RepeatChoice } from '@/domain/eventInput';
import type { ReminderSetting } from '@/domain/reminders';
import { useTheme } from '@/theme';

interface ActivityFormProps {
  /** True when making a new one. */
  isNew?: boolean;
  initial: ActivityDraft;
  members: Member[];
  /** What was chosen before, for everyone on it. */
  savedReminder?: ReminderSetting | null;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: ActivityDraft, reminder: PlanReminderChoice): void;
}

export function ActivityForm({ isNew, initial, savedReminder, members, submitLabel, busy, serverError, onSubmit }: ActivityFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState<ActivityDraft>(initial);
  const [errors, setErrors] = useState<ActivityDraftErrors>({});
  const update = (patch: Partial<ActivityDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const reminder = usePlanReminder({
    isNew,
    saved: savedReminder,
    repeats: draft.repeat !== 'none',
    mine: (meId) => draft.memberId === meId || draft.helperMemberId === meId,
  });
  const dependents = members.filter((m) => m.kind !== 'adult');
  const helpers = members.filter((m) => (m.kind === 'adult' || m.kind === 'teen') && m.id !== draft.memberId);

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <MemberChips
        label="Who is it for?"
        members={dependents}
        selected={draft.memberId ? [draft.memberId] : []}
        mode="single"
        onChange={([memberId]) => update({ memberId: memberId ?? '', helperMemberId: draft.helperMemberId === memberId ? null : draft.helperMemberId })}
      />
      {errors.memberId ? <AppText variant="caption" colour={theme.colours.danger}>{errors.memberId}</AppText> : null}
      <TextField label="Activity" value={draft.title} onChangeText={(title) => update({ title })} placeholder="Swimming lesson" error={errors.title} />
      <TextField label="Place (optional)" value={draft.place} onChangeText={(place) => update({ place })} />
      <TextField
        label="First date"
        value={draft.date}
        onChangeText={(date) => update({ date })}
        placeholder="YYYY-MM-DD"
        keyboardType="numbers-and-punctuation"
        error={errors.date}
      />
      <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
        <View style={{ flex: 1 }}>
          <TextField label="Starts" value={draft.startTime} onChangeText={(startTime) => update({ startTime })} keyboardType="numbers-and-punctuation" error={errors.startTime} />
        </View>
        <View style={{ flex: 1 }}>
          <TextField label="Ends (optional)" value={draft.endTime} onChangeText={(endTime) => update({ endTime })} keyboardType="numbers-and-punctuation" error={errors.endTime} />
        </View>
      </View>
      <ChoiceChips<RepeatChoice>
        label="Repeats"
        value={draft.repeat}
        onChange={(repeat) => update({ repeat })}
        options={[
          { value: 'none', label: 'Once' },
          { value: 'weekly', label: 'Weekly' },
          { value: 'daily', label: 'Daily' },
        ]}
      />
      <MemberChips
        label="Who helps?"
        members={helpers}
        selected={draft.helperMemberId ? [draft.helperMemberId] : []}
        mode="single"
        onChange={([helperMemberId]) => update({ helperMemberId: helperMemberId ?? null })}
      />
      <TextField label="Notes (optional)" value={draft.notes} onChangeText={(notes) => update({ notes })} placeholder="Bring goggles" />
      <PlanReminderPicker state={reminder} />
      {serverError ? <AppText variant="caption" colour={theme.colours.danger}>{serverError}</AppText> : null}
      <Button
        label={submitLabel}
        loading={busy}
        onPress={() => {
          const found = validateActivityDraft(draft);
          setErrors(found);
          const reminderOk = reminder.check();
          if (reminderOk && Object.keys(found).length === 0) onSubmit(draft, reminder.take());
        }}
      />
    </Card>
  );
}
