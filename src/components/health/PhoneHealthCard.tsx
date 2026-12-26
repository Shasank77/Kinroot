import { useState } from 'react';
import { Platform, View } from 'react-native';

import { AppText, Button, Card, CardTitle, LoadingRows, TierBadge } from '@/components/ui';
import { useHealthStore, usePhoneHealthChoices, usePhoneHealthDay, useSavePhoneHealthChoices } from '@/data/health';
import { useMyPlan } from '@/data/hooks';
import { formatLength } from '@/domain/health';
import { planIncludes } from '@/domain/plans';
import { phoneHealth } from '@/lib/phoneHealth';
import { useTheme } from '@/theme';

const STORE_NAME = Platform.OS === 'ios' ? 'Apple Health' : 'Health Connect';

/** Today's steps, sleep and active minutes from the phone. Part of Pro. */
export function PhoneHealthCard({ today }: { today: Date }) {
  const theme = useTheme();
  const included = planIncludes(useMyPlan().data ?? 'free', 'pro');
  const store = useHealthStore().data;
  const choices = usePhoneHealthChoices().data;
  const save = useSavePhoneHealthChoices();
  const phone = usePhoneHealthDay(today);
  const [message, setMessage] = useState<string>();

  const turnOn = async () => {
    setMessage(undefined);
    try {
      if (await phoneHealth.ask()) save.mutate({ enabled: true });
      else setMessage(`Nothing was allowed. You can change that in ${STORE_NAME}.`);
    } catch {
      setMessage(`${STORE_NAME} didn’t open. Try again in a moment.`);
    }
  };

  const day = phone.day;
  const empty = day && day.steps === null && day.sleepMinutes === null && day.activeMinutes === null;

  return (
    <Card>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <CardTitle icon="steps">Steps and sleep</CardTitle>
        {included ? null : <TierBadge tier="pro" />}
      </View>
      {!included ? (
        <AppText muted>Pro shows today’s steps, sleep and active minutes from Apple Health or Health Connect.</AppText>
      ) : Platform.OS === 'web' ? (
        <AppText muted>Open Kinroot on your phone to see your steps and sleep from Apple Health or Health Connect.</AppText>
      ) : store === undefined || !choices ? (
        <LoadingRows rows={2} />
      ) : store === 'needs-app' ? (
        <AppText muted>Install or update Health Connect from Google Play, then open Kinroot again.</AppText>
      ) : store === 'unavailable' ? (
        <AppText muted>This phone or this version of Kinroot can’t read health data.</AppText>
      ) : !choices.enabled ? (
        <>
          <AppText muted>
            Show today’s steps, sleep and active minutes from {STORE_NAME}. Kinroot only reads them, and they stay on this phone.
          </AppText>
          <Button label={`Connect ${STORE_NAME}`} loading={save.isPending} onPress={turnOn} />
        </>
      ) : (
        <>
          {!day ? (
            <AppText muted>Reading {STORE_NAME}…</AppText>
          ) : (
            <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
              <Stat label="Steps today" value={day.steps === null ? '–' : day.steps.toLocaleString('en-AU')} />
              <Stat label="Last sleep" value={day.sleepMinutes === null ? '–' : formatLength(day.sleepMinutes)} />
              <Stat label="Active today" value={day.activeMinutes === null ? '–' : formatLength(day.activeMinutes)} />
            </View>
          )}
          {empty ? (
            <AppText variant="caption" muted>
              {Platform.OS === 'ios'
                ? 'Nothing yet. If that seems wrong, open the Health app, tap your picture, then Apps, and allow Kinroot. Sleep and active minutes usually need an Apple Watch.'
                : 'Nothing yet. Health Connect shows what other apps save to it, such as Samsung Health, Fitbit or Google Fit. Check they are connected to it.'}
            </AppText>
          ) : null}
          <Button
            label={`Stop reading ${STORE_NAME}`}
            variant="secondary"
            loading={save.isPending}
            onPress={() => save.mutate({ enabled: false })}
          />
        </>
      )}
      {message ? (
        <AppText variant="caption" muted>
          {message}
        </AppText>
      ) : null}
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View accessible style={{ flex: 1 }}>
      <AppText variant="title" colour={theme.colours.primary}>
        {value}
      </AppText>
      <AppText variant="caption" muted>
        {label}
      </AppText>
    </View>
  );
}
