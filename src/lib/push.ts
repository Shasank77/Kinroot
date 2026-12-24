/**
 * Push notifications sent by the server, such as being given a task. Each
 * phone registers its Expo push token for the signed-in person. Until the
 * Expo project and its push keys are set up (docs/setup.md), registering
 * does nothing, and new tasks still show in the app and the brief.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { router, type Href } from 'expo-router';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { notifyStatus, setUpNotifications } from './notifications';
import { supabase } from './supabase';

// Kept on the phone, so signing out after a restart still takes it off the list.
const TOKEN_KEY = 'kinroot-push-token';
let registered = false;

/** Registers this phone, once the person has allowed notifications. Safe to call often. */
export async function registerForPush(): Promise<void> {
  if (Platform.OS === 'web' || !supabase || registered) return;
  const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId || (await notifyStatus()) !== 'allowed') return;
  setUpNotifications();
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('tasks', { name: 'Tasks', importance: AndroidImportance.HIGH });
  }
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  const { error } = await supabase.rpc('register_device', { token, device_platform: Platform.OS });
  if (error) return;
  registered = true;
  await AsyncStorage.setItem(TOKEN_KEY, token);
}

/** Stops this phone getting the person's notifications. Call before signing out. */
export async function unregisterForPush(): Promise<void> {
  if (Platform.OS === 'web' || !supabase) return;
  registered = false;
  const token = await AsyncStorage.getItem(TOKEN_KEY);
  if (!token) return;
  await supabase.from('devices').delete().eq('push_token', token);
  await AsyncStorage.removeItem(TOKEN_KEY);
}

/** Stops all of the person's phones getting their notifications, such as a lost one. Call before signing out everywhere. */
export async function unregisterEveryPhone(): Promise<void> {
  // Row-level security limits this to the person's own.
  await supabase?.from('devices').delete().not('id', 'is', null);
}

/** Registers the phone while someone is in a household, and opens the right tab from a tapped notification. */
export function usePush(memberId: string | undefined): void {
  useEffect(() => {
    if (!memberId || Platform.OS === 'web') return;
    // Tried again each time the app comes back, in case it was offline or
    // notifications have since been allowed.
    const register = () => registerForPush().catch(() => undefined);
    register();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') register();
    });
    return () => appState.remove();
  }, [memberId]);

  useEffect(() => {
    if (!memberId || Platform.OS === 'web') return;
    const open = (response: Notifications.NotificationResponse | null) => {
      const url = response?.notification.request.content.data?.url;
      if (typeof url !== 'string' || !/^\/(family|(event|activity|task)\/[\w-]+)?$/.test(url)) return;
      Notifications.clearLastNotificationResponse();
      router.navigate(url as Href);
    };
    open(Notifications.getLastNotificationResponse());
    const tapped = Notifications.addNotificationResponseReceivedListener(open);
    return () => tapped.remove();
  }, [memberId]);
}
