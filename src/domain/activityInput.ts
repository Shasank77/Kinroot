/** The activity form: someone's regular activity and who helps. */
import { cleanSteps, END_TIME_ERROR, endAt, endFits, parseDate, repeatToRule, ruleToRepeat, toDateText, type RepeatChoice } from './eventInput';
import type { Activity, ActivityInput } from './family';

export interface ActivityDraft {
  memberId: string;
  title: string;
  place: string;
  date: string;
  startTime: string;
  endTime: string;
  repeat: RepeatChoice;
  helperMemberId: string | null;
  notes: string;
  /** As typed, so one may be empty. */
  steps: string[];
}

/** What each part of the form is called when someone else changed it. */
export const ACTIVITY_PARTS: Record<keyof ActivityDraft, string> = {
  memberId: 'person',
  title: 'name',
  place: 'place',
  date: 'date',
  startTime: 'time',
  endTime: 'time',
  repeat: 'repeat',
  helperMemberId: 'helper',
  notes: 'notes',
  steps: 'steps',
};

export type ActivityDraftErrors = Partial<Record<'memberId' | 'title' | 'date' | 'startTime' | 'endTime', string>>;

const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;

export function newActivityDraft(day: Date, memberId = ''): ActivityDraft {
  return {
    memberId,
    title: '',
    place: '',
    date: toDateText(day),
    startTime: '15:30',
    endTime: '16:30',
    repeat: 'weekly',
    helperMemberId: null,
    notes: '',
    steps: [],
  };
}

export function validateActivityDraft(draft: ActivityDraft): ActivityDraftErrors {
  const errors: ActivityDraftErrors = {};
  if (!draft.memberId) errors.memberId = 'Pick who the activity is for.';
  if (!draft.title.trim()) errors.title = 'Add what the activity is, for example Swimming.';
  if (!parseDate(draft.date)) errors.date = 'Pick a date.';
  if (!TIME.test(draft.startTime)) errors.startTime = 'Pick a time.';
  if (draft.endTime && !TIME.test(draft.endTime)) errors.endTime = 'Pick a time.';
  else if (draft.endTime && TIME.test(draft.startTime) && !endFits(draft.startTime, draft.endTime)) {
    errors.endTime = END_TIME_ERROR;
  }
  return errors;
}

export function activityDraftToInput(draft: ActivityDraft): ActivityInput {
  const day = parseDate(draft.date)!;
  const at = (time: string) => {
    const [h, m] = time.split(':').map(Number);
    return new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
  };
  return {
    memberId: draft.memberId,
    title: draft.title.trim(),
    place: draft.place.trim() || null,
    startsAt: at(draft.startTime).toISOString(),
    endsAt: draft.endTime ? endAt(day, draft.startTime, draft.endTime).toISOString() : null,
    repeatRule: repeatToRule(draft.repeat, day),
    helperMemberId: draft.helperMemberId,
    notes: draft.notes.trim() || null,
    steps: cleanSteps(draft.steps),
  };
}

export function activityToDraft(activity: Activity): ActivityDraft {
  const start = new Date(activity.startsAt);
  const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return {
    memberId: activity.memberId,
    title: activity.title,
    place: activity.place ?? '',
    date: toDateText(start),
    startTime: hhmm(start),
    endTime: activity.endsAt ? hhmm(new Date(activity.endsAt)) : '',
    repeat: ruleToRepeat(activity.repeatRule),
    helperMemberId: activity.helperMemberId,
    notes: activity.notes ?? '',
    steps: activity.steps ?? [],
  };
}
