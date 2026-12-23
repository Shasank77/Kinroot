/**
 * Reads the calendars on this phone with expo-calendar. Nothing here
 * writes to the phone's calendars, and nothing read leaves the phone.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Calendar from 'expo-calendar';
import { Platform } from 'react-native';

import { parsePhoneSettings, type PhoneCalendar, type PhoneCalendarSettings, type PhoneEvent } from '@/domain/phoneCalendar';

const SETTINGS_KEY = 'kinroot-phone-calendars';

export type CalendarAccess = 'allowed' | 'not-asked' | 'blocked' | 'unsupported';

export const phoneCalendarsSupported = Platform.OS !== 'web';

export async function calendarAccess(): Promise<CalendarAccess> {
  if (!phoneCalendarsSupported) return 'unsupported';
  const { status, canAskAgain } = await Calendar.getCalendarPermissions();
  if (status === 'granted') return 'allowed';
  return canAskAgain ? 'not-asked' : 'blocked';
}

/** Shows the phone's own prompt to read its calendars, if it can still be shown. */
export async function askCalendarAccess(): Promise<CalendarAccess> {
  const current = await calendarAccess();
  if (current !== 'not-asked') return current;
  await Calendar.requestCalendarPermissions();
  return calendarAccess();
}

export async function listPhoneCalendars(): Promise<PhoneCalendar[]> {
  if ((await calendarAccess()) !== 'allowed') return [];
  const calendars = await Calendar.getCalendars(Calendar.EntityTypes.EVENT);
  return calendars
    .map((c) => ({ id: c.id, title: c.title, colour: c.color ?? null, account: c.source?.name ?? null }))
    .sort((a, b) => (a.account ?? '').localeCompare(b.account ?? '') || a.title.localeCompare(b.title));
}

export async function listPhoneEvents(calendarIds: string[], from: Date, to: Date): Promise<PhoneEvent[]> {
  if (calendarIds.length === 0 || (await calendarAccess()) !== 'allowed') return [];
  const events = await Calendar.listEvents(calendarIds, from, to);
  return events.map((e) => ({
    id: e.id,
    calendarId: e.calendarId,
    title: e.title,
    start: new Date(e.startDate),
    end: new Date(e.endDate),
    allDay: e.allDay,
  }));
}

export async function loadPhoneSettings(): Promise<PhoneCalendarSettings> {
  return parsePhoneSettings(await AsyncStorage.getItem(SETTINGS_KEY));
}

export async function savePhoneSettings(settings: PhoneCalendarSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

/** Forgets the chosen calendars, for sign-out. */
export async function clearPhoneSettings(): Promise<void> {
  await AsyncStorage.removeItem(SETTINGS_KEY);
}
