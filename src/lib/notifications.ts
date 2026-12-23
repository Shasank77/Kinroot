/**
 * Local phone notifications for the morning and evening brief. They are
 * scheduled on the device for the next few days, so no push server or
 * Expo account is needed yet. The web app shows the brief on Today only.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { BRIEF_NOTIFICATION_PREFIX, type PlannedNotification } from '@/domain/brief';

export type NotifyStatus = 'allowed' | 'not-asked' | 'blocked' | 'unsupported';

const CHANNEL = 'brief';
let handlerSet = false;

/** Shows notifications that arrive while the app is open. */
export function setUpNotifications() {
  if (handlerSet || Platform.OS === 'web') return;
  handlerSet = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
}

export async function notifyStatus(): Promise<NotifyStatus> {
  if (Platform.OS === 'web') return 'unsupported';
  const { status, canAskAgain } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return 'allowed';
  return canAskAgain ? 'not-asked' : 'blocked';
}

/** Shows the phone's own permission prompt, if it can still be shown. */
export async function askToNotify(): Promise<NotifyStatus> {
  if (Platform.OS === 'web') return 'unsupported';
  const current = await notifyStatus();
  if (current !== 'not-asked') return current;
  await Notifications.requestPermissionsAsync();
  return notifyStatus();
}

/**
 * Replaces Kinroot's scheduled brief notifications with the planned ones.
 * Leaves every other notification alone. Does nothing until the person
 * has allowed notifications.
 */
export async function scheduleBriefNotifications(planned: PlannedNotification[]): Promise<void> {
  if (Platform.OS === 'web') return;
  setUpNotifications();
  if ((await notifyStatus()) !== 'allowed') return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Morning brief',
      importance: AndroidImportance.DEFAULT,
    });
  }

  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter((n) => n.identifier.startsWith(BRIEF_NOTIFICATION_PREFIX))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );

  for (const item of planned) {
    await Notifications.scheduleNotificationAsync({
      identifier: item.identifier,
      content: { title: item.title, body: item.body, data: { url: '/' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at, channelId: CHANNEL },
    });
  }
}
