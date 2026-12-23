import { useState } from 'react';
import { Switch, View } from 'react-native';

import { AppText, Button, Card, ChoiceChips, TextField, TierBadge } from '@/components/ui';
import { useSaveHealthSettings, useSleepWindows } from '@/data/health';
import { errorText, useMyPlan } from '@/data/hooks';
import { describeWindow, formatLength, nextSleep, type HealthSettings } from '@/domain/health';
import { planIncludes } from '@/domain/plans';
import { addDays, startOfDay } from '@/domain/recurrence';
import { formatTime, parseTime } from '@/domain/time';
import { useTheme } from '@/theme';

/** Other nights this week to point out when a shift moves them. */
const AHEAD_DAYS = 7;

const LENGTHS = [360, 420, 480, 540].map((m) => ({ value: String(m), label: formatLength(m) }));

/** When to sleep around shifts, and muting alerts for it. Part of Plus. */
export function SleepCard({ now, settings }: { now: Date; settings: HealthSettings }) {
  const theme = useTheme();
  const plan = useMyPlan().data ?? 'free';
  const windows = useSleepWindows(settings);
  const save = useSaveHealthSettings();
  const [bedtime, setBedtime] = useState(formatTime(settings.bedtime));
  const [error, setError] = useState<string>();
  const included = planIncludes(plan, 'plus');

  const next = windows ? nextSleep(windows, now) : null;
  const weekEnd = addDays(startOfDay(now), AHEAD_DAYS);
  const moved = (windows ?? []).filter((w) => w !== next && w.aroundWork && w.start > now && w.start < weekEnd);

  const saveBedtime = () => {
    const time = parseTime(bedtime);
    setError(time ? undefined : 'Enter a time like 10:30 pm.');
    if (!time) return;
    setBedtime(formatTime(time));
    if (time !== settings.bedtime) save.mutate({ ...settings, bedtime: time });
  };

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <AppText variant="subtitle">Sleep window</AppText>
        {included ? null : <TierBadge tier="plus" />}
      </View>
      {!included ? (
        <AppText muted>Plus suggests when to sleep around your shifts, and mutes alerts while you do.</AppText>
      ) : (
        <>
          {next ? (
            <View>
              <AppText variant="title" colour={theme.colours.primary}>
                {next.start <= now ? `Now, until ${describeWindow(next, now).split(' to ')[1]}` : describeWindow(next, now)}
              </AppText>
              <AppText variant="caption" muted>
                {next.short
                  ? `Only ${formatLength((next.end.getTime() - next.start.getTime()) / 60_000)}, because work leaves no longer stretch.`
                  : next.aroundWork
                    ? 'Moved to fit around your work.'
                    : 'Your usual time.'}
              </AppText>
            </View>
          ) : (
            <AppText muted>Working it out…</AppText>
          )}
          {moved.length ? (
            <View>
              <AppText variant="caption">Also moved for work this week</AppText>
              {moved.map((w) => (
                <AppText key={w.start.getTime()} variant="caption" muted>
                  {describeWindow(w, now)}
                  {w.short ? ' (short)' : ''}
                </AppText>
              ))}
            </View>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.md, minHeight: 44 }}>
            <View style={{ flex: 1 }}>
              <AppText>Mute alerts while I sleep</AppText>
              <AppText variant="caption" muted>
                Task alerts wait on Today, and the morning brief comes when you wake. Reminders you set yourself still come.
              </AppText>
            </View>
            <Switch
              accessibilityLabel="Mute alerts while I sleep"
              value={settings.muteWhileAsleep}
              onValueChange={(muteWhileAsleep) => save.mutate({ ...settings, muteWhileAsleep })}
              trackColor={{ true: theme.colours.primary, false: theme.colours.border }}
            />
          </View>
          <ChoiceChips
            label="Sleep I want"
            value={String(settings.sleepMinutes)}
            onChange={(value) => save.mutate({ ...settings, sleepMinutes: Number(value) })}
            options={LENGTHS}
          />
          <TextField label="Usual bedtime" value={bedtime} onChangeText={setBedtime} error={error} autoCapitalize="none" onSubmitEditing={saveBedtime} />
          {parseTime(bedtime) === settings.bedtime ? null : (
            <Button label="Save bedtime" variant="secondary" loading={save.isPending} onPress={saveBedtime} />
          )}
          {save.error ? <AppText colour={theme.colours.danger}>{errorText(save.error)}</AppText> : null}
        </>
      )}
    </Card>
  );
}
