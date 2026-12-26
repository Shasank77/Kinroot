import { useState } from 'react';

import { AppText, Card, SaveState, SwitchRow, TimeField } from '@/components/ui';
import { errorText, useUpdateMember } from '@/data/hooks';
import { useNotifyPermission } from '@/data/reminders';
import type { Member } from '@/data/types';
import { formatTime, parseTime } from '@/domain/time';
import { useAutoSave } from '@/lib/autoSave';
import type { NotifyStatus } from '@/lib/notifications';
import { useTheme } from '@/theme';

const STATUS_TEXT: Record<NotifyStatus, string | null> = {
  allowed: null,
  'not-asked': 'Your phone hasn’t been asked whether Kinroot may send notifications. Turn this off and on again to be asked.',
  blocked: 'Notifications for Kinroot are off in your phone’s settings, so the brief shows on Today only.',
  unsupported: 'On the web the brief shows on Today. The phone app sends it as a notification.',
};

/** When someone first asks for an evening look at tomorrow. */
const USUAL_EVENING = '20:00';

interface Draft {
  on: boolean;
  morning: string;
  eveningOn: boolean;
  evening: string;
}

/** Settings: when the morning brief comes, and the optional evening look at tomorrow. Each change saves by itself. */
export function BriefSettings({ me }: { me: Member }) {
  const theme = useTheme();
  const update = useUpdateMember();
  const { status, ask } = useNotifyPermission();
  const [draft, setDraft] = useState<Draft>({
    on: me.briefEnabled,
    morning: formatTime(me.briefTime),
    eveningOn: !!me.eveningBriefTime,
    evening: formatTime(me.eveningBriefTime ?? USUAL_EVENING),
  });
  const save = useAutoSave(({ on, morning, eveningOn, evening }: Draft) => {
    const briefTime = parseTime(morning);
    const eveningTime = parseTime(evening);
    if (!briefTime || (eveningOn && !eveningTime)) return;
    update.mutate({ id: me.id, patch: { briefEnabled: on, briefTime, eveningBriefTime: eveningOn ? eveningTime : null } });
  });
  const change = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    setDraft(next);
    save(next);
    if (patch.on) ask().catch(() => undefined);
  };
  const morningError = parseTime(draft.morning) ? undefined : 'Pick a time.';
  const eveningError = parseTime(draft.evening) ? undefined : 'Pick a time.';
  const note = draft.on && status ? STATUS_TEXT[status] : null;

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <AppText muted>Your day in one short read: your work, tasks and plans, and who you’re helping.</AppText>
      <SwitchRow label="Phone reminders" value={draft.on} onChange={(on) => change({ on })} />
      {draft.on ? (
        <>
          <TimeField label="Morning brief time" value={draft.morning} onChange={(morning) => change({ morning })} error={morningError} />
          <SwitchRow label="Evening look at tomorrow" value={draft.eveningOn} onChange={(eveningOn) => change({ eveningOn })} />
          {draft.eveningOn ? <TimeField label="Evening time" value={draft.evening} onChange={(evening) => change({ evening })} error={eveningError} /> : null}
        </>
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
