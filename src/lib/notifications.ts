/**
 * Local phone notifications: the brief, and activity reminders. They are
 * scheduled on the device for the next few days, so no push server or
 * Expo account is needed yet. The web app shows the brief on Today only and has no
 * activity reminders.
 */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { BRIEF_NOTIFICATION_PREFIX, type PlannedNotification } from '@/domain/brief';
import { REMINDER_NOTIFICATION_PREFIX } from '@/domain/reminders';

export type NotifyStatus = 'allowed' | 'not-asked' | 'blocked' | 'unsupported';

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

interface Channel {
  id: string;
  name: string;
  importance: AndroidImportance;
}

// One change at a time, so a slow earlier run can't put back what a later one took off.
let queue: Promise<void> = Promise.resolve();
function inTurn(run: () => Promise<void>): Promise<void> {
  const result = queue.then(run);
  queue = result.catch(() => undefined);
  return result;
}

async function cancelScheduled(prefix: string): Promise<void> {
  const existing = await Notifications.getAllScheduledNotificationsAsync();
  await Promise.all(
    existing
      .filter((n) => n.identifier.startsWith(prefix))
      .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier)),
  );
}

/**
 * Replaces the scheduled notifications whose identifiers start with `prefix`
 * with the planned ones, and leaves every other notification alone. Does
 * nothing until the person has allowed notifications.
 */
async function replaceScheduled(prefix: string, channel: Channel, planned: PlannedNotification[]): Promise<void> {
  if (Platform.OS === 'web') return;
  setUpNotifications();
  if ((await notifyStatus()) !== 'allowed') return;

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(channel.id, { name: channel.name, importance: channel.importance });
  }
  await cancelScheduled(prefix);
  for (const item of planned) {
    await Notifications.scheduleNotificationAsync({
      identifier: item.identifier,
      content: { title: item.title, body: item.body, data: { url: item.url ?? '/' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: item.at, channelId: channel.id },
    });
  }
}

export function scheduleBriefNotifications(planned: PlannedNotification[]): Promise<void> {
  const channel = { id: 'brief', name: 'Morning brief', importance: AndroidImportance.DEFAULT };
  return inTurn(() => replaceScheduled(BRIEF_NOTIFICATION_PREFIX, channel, planned));
}

export function scheduleReminderNotifications(planned: PlannedNotification[]): Promise<void> {
  const channel = { id: 'activities', name: 'Activity reminders', importance: AndroidImportance.HIGH };
  return inTurn(() => replaceScheduled(REMINDER_NOTIFICATION_PREFIX, channel, planned));
}

/** Takes activity reminders off the phone, so they stop when the person signs out. */
export function clearReminderNotifications(): Promise<void> {
  if (Platform.OS === 'web') return Promise.resolve();
  return inTurn(() => cancelScheduled(REMINDER_NOTIFICATION_PREFIX));
}
