import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

import { AppText, Button, Card, ChoiceChips, TextField } from '@/components/ui';
import { errorText, useUpdateMember } from '@/data/hooks';
import type { Member } from '@/data/types';
import { formatTime, parseTime } from '@/domain/time';
import { askToNotify, notifyStatus, type NotifyStatus } from '@/lib/notifications';
import { useTheme } from '@/theme';

type OnOff = 'on' | 'off';

const STATUS_TEXT: Record<NotifyStatus, string | null> = {
  allowed: null,
  'not-asked': 'Your phone will ask whether Kinroot may send notifications when you save.',
  blocked: 'Notifications for Kinroot are off in your phone’s settings, so the brief shows on Today only.',
  unsupported: 'On the web the brief shows on Today. The phone app sends it as a notification.',
};

/** Me tab: when the morning brief comes, and the optional evening look at tomorrow. */
export function BriefSettings({ me }: { me: Member }) {
  const theme = useTheme();
  const update = useUpdateMember();
  const [onOff, setOnOff] = useState<OnOff>(me.briefEnabled ? 'on' : 'off');
  const [morning, setMorning] = useState(formatTime(me.briefTime));
  const [evening, setEvening] = useState(me.eveningBriefTime ? formatTime(me.eveningBriefTime) : '');
  const [errors, setErrors] = useState<{ morning?: string; evening?: string }>({});
  const [status, setStatus] = useState<NotifyStatus>(Platform.OS === 'web' ? 'unsupported' : 'not-asked');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    notifyStatus().then(setStatus).catch(() => undefined);
  }, []);

  const save = async () => {
    const morningTime = parseTime(morning);
    const eveningTime = evening.trim() ? parseTime(evening) : null;
    const next = {
      morning: morningTime ? undefined : 'Enter a time like 6:00 am.',
      evening: evening.trim() && !eveningTime ? 'Enter a time like 8:00 pm, or leave it empty.' : undefined,
    };
    setErrors(next);
    setSaved(false);
    if (next.morning || next.evening || !morningTime) return;
    await update.mutateAsync({
      id: me.id,
      patch: { briefEnabled: onOff === 'on', briefTime: morningTime, eveningBriefTime: eveningTime },
    });
    setMorning(formatTime(morningTime));
    setEvening(eveningTime ? formatTime(eveningTime) : '');
    setSaved(true);
    if (onOff === 'on') setStatus(await askToNotify());
  };

  const note = onOff === 'on' ? STATUS_TEXT[status] : null;

  return (
    <Card>
      <AppText variant="subtitle">Morning brief</AppText>
      <AppText muted>Your day in one short read: your work, the household’s plans and who you’re helping.</AppText>
      <ChoiceChips<OnOff>
        label="Phone reminders"
        value={onOff}
        onChange={setOnOff}
        options={[
          { value: 'on', label: 'On' },
          { value: 'off', label: 'Off' },
        ]}
      />
      {onOff === 'on' ? (
        <>
          <TextField label="Morning brief time" value={morning} onChangeText={setMorning} error={errors.morning} autoCapitalize="none" />
          <TextField
            label="Evening look at tomorrow (optional)"
            value={evening}
            onChangeText={setEvening}
            error={errors.evening}
            hint="Leave empty for no evening reminder."
            placeholder="8:00 pm"
            autoCapitalize="none"
          />
        </>
      ) : null}
      {note ? (
        <AppText variant="caption" muted>
          {note}
        </AppText>
      ) : null}
      {update.error ? <AppText colour={theme.colours.danger}>{errorText(update.error)}</AppText> : null}
      <Button label="Save brief settings" onPress={save} loading={update.isPending} />
      {saved ? (
        <AppText variant="caption" colour={theme.colours.primary}>
          Saved.
        </AppText>
      ) : null}
    </Card>
  );
}
