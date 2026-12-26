import { useState } from 'react';

import { AppText, Card, SaveState, SwitchRow } from '@/components/ui';
import { errorText, useUpdateMember } from '@/data/hooks';
import { useNotifyPermission, usePlannedReminders } from '@/data/reminders';
import type { Member } from '@/data/types';
import { draftToReminder, REMINDER_DAYS, reminderToDraft, validateReminderDraft, type ReminderDraft } from '@/domain/reminders';
import { useAutoSave } from '@/lib/autoSave';
import { useNow } from '@/lib/useNow';

import { MinutesChoice } from './MinutesChoice';

/** Settings: all activity reminders on or off, and the usual time before. Each change saves by itself. */
export function ReminderSettings({ me }: { me: Member }) {
  const update = useUpdateMember();
  const { status, ask } = useNotifyPermission();
  const count = usePlannedReminders(useNow())?.length;
  const [draft, setDraft] = useState<ReminderDraft>(() => reminderToDraft({ enabled: me.remindersEnabled, minutesBefore: me.reminderMinutes }, null));
  const error = validateReminderDraft(draft);
  const save = useAutoSave((next: ReminderDraft) => {
    if (validateReminderDraft(next)) return;
    const { enabled, minutesBefore } = draftToReminder(next);
    update.mutate({ id: me.id, patch: { remindersEnabled: enabled, ...(minutesBefore === null ? {} : { reminderMinutes: minutesBefore }) } });
  });
  const change = (patch: Partial<ReminderDraft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    save(next);
    if (patch.enabled) ask().catch(() => undefined);
  };

  const note =
    status === 'blocked'
      ? 'Notifications for Kinroot are off in your phone’s settings, so no reminders will show.'
      : status === 'unsupported'
        ? 'Reminders come to the Kinroot phone app, not the web.'
        : status === 'not-asked' && draft.enabled
          ? 'Your phone will ask whether Kinroot may send notifications if you turn this off and on again.'
          : null;

  return (
    <Card>
      <AppText muted>
        A notification before an activity or event starts or a task is due, apart from your brief. Unless whoever made it chose
        otherwise, they’re on for one-off plans you’re part of and off for ones that repeat. Open any plan to change yours.
      </AppText>
      <SwitchRow label="All activity reminders" value={draft.enabled} onChange={(enabled) => change({ enabled })} />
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
      <SaveState saving={update.isPending && !update.isPaused} saved={update.isSuccess} waiting={update.isPaused} error={errorText(update.error)} />
    </Card>
  );
}
