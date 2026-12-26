/** Reads the day and time someone typed in a task, such as "Bins out Tuesday 7 pm". */
import { parseDate, toDateText } from './eventInput';
import { addDays, startOfDay } from './recurrence';
import { parseTime } from './time';

export interface TaskText {
  /** What is left once the day and time are taken out. */
  title: string;
  date: string; // YYYY-MM-DD
  time: string | null; // HH:MM
}

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const DAY = '(?:(next|this)\\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s(?:day)?)?|wed(?:nesday)?|thu(?:rs?(?:day)?)?|fri(?:day)?|sat(?:urday)?)';
const MONTH = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

/** Each way to say a day, and the date it means. Only at the end of what was typed, or before the time there. */
const DATES: { pattern: string; read(match: string[], today: Date): Date | null }[] = [
  { pattern: 'today|tonight', read: (_, today) => today },
  { pattern: 'tomorrow|tmrw?', read: (_, today) => addDays(today, 1) },
  {
    pattern: DAY,
    // The next one to come. "Next Friday" on a Friday, or "Friday" on a Friday, is a week away; "this Friday" is today.
    read: ([, which, name], today) => {
      const wanted = DAYS.findIndex((d) => d.startsWith(name.toLowerCase().slice(0, 3)));
      const ahead = (wanted - today.getDay() + 7) % 7;
      return addDays(today, ahead === 0 && which?.toLowerCase() !== 'this' ? 7 : ahead);
    },
  },
  { pattern: `(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTH}`, read: ([, day, month], today) => dayAndMonth(day, month, today) },
  { pattern: `${MONTH}\\s+(\\d{1,2})(?:st|nd|rd|th)?`, read: ([, month, day], today) => dayAndMonth(day, month, today) },
];

/** A bare number isn't a time: "Buy eggs for 6" is about eggs. */
const TIME = '(?:at\\s+)?(\\d{1,2}(?:[:.]\\d{2})?\\s?(?:am|pm|a\\.m\\.|p\\.m\\.)|(?:[01]?\\d|2[0-3]):[0-5]\\d|noon|midday)|at\\s+(\\d{1,2}(?:[:.]\\d{2})?)';

/** The day and time at the end of the text, or null when there is neither, or nothing else was typed. */
export function readTaskText(text: string, now: Date): TaskText | null {
  const today = startOfDay(now);
  let title = text.trim().replace(/\s+/g, ' ');
  let time: string | null = null;
  let date: Date | null = null;
  // The time can come after the day or before it.
  for (let i = 0; i < 2; i += 1) {
    const clock: RegExpExecArray | null = time ? null : ending(title, TIME);
    const read: string | null = clock && readTime(clock[1] ?? clock[2]);
    if (clock && read) {
      time = read;
      title = before(title, clock);
    }
    if (date) continue;
    for (const { pattern, read: readDate } of DATES) {
      const match = ending(title, pattern);
      const day = match && readDate(match, today);
      if (match && day) {
        date = day;
        title = before(title, match);
        break;
      }
    }
  }
  if ((!date && !time) || !title) return null;
  // A time alone is the next one to come.
  const day = date ?? (time! > clockText(now) ? today : addDays(today, 1));
  return { title, date: toDateText(day), time };
}

function ending(text: string, pattern: string): RegExpExecArray | null {
  const match = new RegExp(`(?:^|\\s)(?:(?:on|by|due)\\s+)?(?:${pattern})[.,]?$`, 'i').exec(text);
  return match;
}

function before(text: string, match: RegExpExecArray): string {
  return text.slice(0, match.index).replace(/[\s,]+$/, '');
}

function readTime(text: string): string | null {
  if (/noon|midday/i.test(text)) return '12:00';
  // Nobody means seven in the morning by "dinner at 7", so an hour alone from 1 to 7 is in the afternoon.
  const hour = /^\d{1,2}$/.test(text) ? Number(text) : null;
  return parseTime(hour !== null && hour >= 1 && hour <= 7 ? `${hour} pm` : text);
}

function dayAndMonth(day: string, month: string, today: Date): Date | null {
  const index = MONTHS.indexOf(month.toLowerCase().slice(0, 3));
  const inYear = (year: number) => parseDate(`${year}-${String(index + 1).padStart(2, '0')}-${day.padStart(2, '0')}`);
  const date = inYear(today.getFullYear());
  return date && date < today ? inYear(today.getFullYear() + 1) : date;
}

function clockText(now: Date): string {
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}
