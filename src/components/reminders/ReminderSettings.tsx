import { useState } from 'react';

import { AppText, Button, Card, ChoiceChips, ErrorText } from '@/components/ui';
import { errorText, useUpdateMember } from '@/data/hooks';
import { useNotifyPermission, usePlannedReminders } from '@/data/reminders';
import type { Member } from '@/data/types';
import { draftToReminder, REMINDER_DAYS, reminderToDraft, validateReminderDraft, type ReminderDraft } from '@/domain/reminders';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

import { MinutesChoice } from './MinutesChoice';

/** Settings: all activity reminders on or off, and the usual time before. */
export function ReminderSettings({ me }: { me: Member }) {
  const theme = useTheme();
  const update = useUpdateMember();
  const { status, ask } = useNotifyPermission();
  const count = usePlannedReminders(useNow())?.length;
  const current = reminderToDraft({ enabled: me.remindersEnabled, minutesBefore: me.reminderMinutes }, null);
  const [draft, setDraft] = useState<ReminderDraft>(current);
  useUnsavedGuard(draftToReminder(draft), draftToReminder(current));
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState(false);
  const change = (patch: Partial<ReminderDraft>) => {
    setDraft((d) => ({ ...d, ...patch }));
    setError(undefined);
    setSaved(false);
  };

  const save = () => {
    const found = validateReminderDraft(draft);
    setError(found);
    if (found) return;
    const { enabled, minutesBefore } = draftToReminder(draft);
    if (enabled) ask().catch(() => undefined);
    update.mutate(
      { id: me.id, patch: { remindersEnabled: enabled, ...(minutesBefore === null ? {} : { reminderMinutes: minutesBefore }) } },
      { onSuccess: () => setSaved(true) },
    );
  };

  const note =
    status === 'blocked'
      ? 'Notifications for Kinroot are off in your phone’s settings, so no reminders will show.'
      : status === 'unsupported'
        ? 'Reminders come to the Kinroot phone app, not the web.'
        : status === 'not-asked' && draft.enabled
          ? 'Your phone will ask whether Kinroot may send notifications when you save.'
          : null;

  return (
    <Card>
      <AppText muted>
        A notification before an activity or event starts or a task is due, apart from your brief. Unless whoever made it chose
        otherwise, they’re on for one-off plans you’re part of and off for ones that repeat. Open any plan to change yours.
      </AppText>
      <ChoiceChips<'on' | 'off'>
        label="All activity reminders"
        value={draft.enabled ? 'on' : 'off'}
        onChange={(value) => change({ enabled: value === 'on' })}
        options={[
          { value: 'on', label: 'On' },
          { value: 'off', label: 'Off' },
        ]}
      />
      {draft.enabled ? <MinutesChoice label="Usual time before" value={draft} error={error} onChange={change} /> : null}
      {me.remindersEnabled && count !== undefined ? (
        <AppText variant="caption" muted>
          {count === 0 ? 'No reminders' : count === 1 ? '1 reminder' : `${count} reminders`} coming up in the next {REMINDER_DAYS} days.
        </AppText>
      ) : null}
      {note ? (
        <AppText variant="caption" muted>
          {note}
        </AppText>
      ) : null}
      {update.error ? <ErrorText variant="body">{errorText(update.error)}</ErrorText> : null}
      <Button label="Save reminder settings" onPress={save} loading={update.isPending} />
      {saved ? (
        <AppText variant="caption" colour={theme.colours.primary}>
          Saved.
        </AppText>
      ) : null}
    </Card>
  );
}
