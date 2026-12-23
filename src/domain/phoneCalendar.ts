/**
 * Events from the calendars on the person's own phone (Apple Calendar,
 * and any Google or Outlook accounts added to the phone). They are read
 * on the phone, shown only to that person, and never uploaded.
 */
import type { TimelineItem } from './timeline';

export interface PhoneCalendar {
  id: string;
  title: string;
  colour: string | null;
  /** The account it belongs to, like iCloud or a Gmail address. */
  account: string | null;
}

export interface PhoneEvent {
  id: string;
  calendarId: string;
  title: string;
  start: Date;
  end: Date;
  allDay: boolean;
}

export interface PhoneCalendarSettings {
  enabled: boolean;
  calendarIds: string[];
}

export const NO_PHONE_CALENDARS: PhoneCalendarSettings = { enabled: false, calendarIds: [] };

/** Reads saved settings, falling back to off for anything unexpected. */
export function parsePhoneSettings(text: string | null): PhoneCalendarSettings {
  if (!text) return NO_PHONE_CALENDARS;
  try {
    const value = JSON.parse(text) as Partial<PhoneCalendarSettings>;
    const ids = Array.isArray(value.calendarIds) ? value.calendarIds.filter((id): id is string => typeof id === 'string') : [];
    return { enabled: value.enabled === true, calendarIds: ids };
  } catch {
    return NO_PHONE_CALENDARS;
  }
}

/** Phone events as timeline items for the person on this phone. */
export function phoneEventsToItems(
  events: PhoneEvent[],
  calendars: PhoneCalendar[],
  meId: string,
  fallbackColour: string,
): TimelineItem[] {
  const byId = new Map(calendars.map((c) => [c.id, c]));
  return events.map((event) => {
    const calendar = byId.get(event.calendarId);
    return {
      key: `phone:${event.id}:${event.start.getTime()}`,
      kind: 'phone',
      title: event.title.trim() || 'Busy',
      start: event.start,
      end: event.allDay ? null : event.end,
      allDay: event.allDay,
      memberIds: [meId],
      colour: calendar?.colour ?? fallbackColour,
      source: calendar?.title ?? 'Phone calendar',
    };
  });
}
