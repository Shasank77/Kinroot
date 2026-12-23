import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Button, Card } from '@/components/ui';
import { errorText, usePhoneCalendars, usePhoneSettings, useSavePhoneSettings } from '@/data/hooks';
import { askCalendarAccess, calendarAccess, phoneCalendarsSupported, type CalendarAccess } from '@/lib/phoneCalendar';
import { useTheme } from '@/theme';

/** Me tab: show events from the calendars on this phone on Today. */
export function PhoneCalendarSettings() {
  const theme = useTheme();
  const settings = usePhoneSettings();
  const save = useSavePhoneSettings();
  const [access, setAccess] = useState<CalendarAccess>(phoneCalendarsSupported ? 'not-asked' : 'unsupported');
  const calendars = usePhoneCalendars(access === 'allowed');
  const chosen = settings.data?.calendarIds ?? [];
  const on = !!settings.data?.enabled;

  useEffect(() => {
    calendarAccess().then(setAccess).catch(() => undefined);
  }, []);

  if (!phoneCalendarsSupported) {
    return (
      <Card>
        <AppText variant="subtitle">Phone calendars</AppText>
        <AppText muted>Open Kinroot on your phone to show your Apple, Google or Outlook calendar events on Today.</AppText>
      </Card>
    );
  }

  const turnOn = async () => {
    const result = await askCalendarAccess();
    setAccess(result);
    if (result === 'allowed') save.mutate({ enabled: true, calendarIds: chosen });
  };

  const toggle = (id: string) => {
    const next = chosen.includes(id) ? chosen.filter((c) => c !== id) : [...chosen, id];
    save.mutate({ enabled: true, calendarIds: next });
  };

  return (
    <Card>
      <AppText variant="subtitle">Phone calendars</AppText>
      <AppText muted>
        Show events from the calendars on this phone (Apple, and any Google or Outlook accounts added to it) on your Today
        timeline and brief. Only you see them, and they stay on this phone.
      </AppText>

      {access === 'blocked' ? (
        <AppText variant="caption" muted>
          Calendar access for Kinroot is off in your phone’s settings. Turn it on there to show your events.
        </AppText>
      ) : !on || access !== 'allowed' ? (
        <Button label="Show my phone calendars" onPress={turnOn} />
      ) : (
        <>
          {calendars.isLoading ? <AppText muted>Loading calendars…</AppText> : null}
          {(calendars.data ?? []).length === 0 && !calendars.isLoading ? (
            <AppText muted>No calendars found on this phone.</AppText>
          ) : null}
          {(calendars.data ?? []).map((calendar) => {
            const checked = chosen.includes(calendar.id);
            return (
              <Pressable
                key={calendar.id}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                accessibilityLabel={`${calendar.title}${calendar.account ? `, ${calendar.account}` : ''}`}
                onPress={() => toggle(calendar.id)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
                <View
                  style={{
                    width: 22,
                    height: 22,
                    borderRadius: 6,
                    borderWidth: 2,
                    borderColor: calendar.colour ?? theme.colours.primary,
                    backgroundColor: checked ? (calendar.colour ?? theme.colours.primary) : 'transparent',
                  }}
                />
                <View style={{ flex: 1 }}>
                  <AppText>{calendar.title}</AppText>
                  {calendar.account ? (
                    <AppText variant="caption" muted>
                      {calendar.account}
                    </AppText>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
          <Button label="Stop showing phone calendars" variant="secondary" onPress={() => save.mutate({ enabled: false, calendarIds: chosen })} />
        </>
      )}
      {save.error ? <AppText colour={theme.colours.danger}>{errorText(save.error)}</AppText> : null}
    </Card>
  );
}
