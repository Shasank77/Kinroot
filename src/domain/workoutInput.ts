/** What people type into the workout form, and how it becomes a workout. */
import { nextStart, parseDate, toDateText } from './eventInput';
import { workoutMinutes, type Workout, type WorkoutInput } from './health';
import { formatTime, parseTime } from './time';

export interface WorkoutDraft {
  title: string;
  date: string; // YYYY-MM-DD
  startTime: string;
  minutes: string;
  done: boolean;
}

export type WorkoutDraftErrors = Partial<Record<'title' | 'date' | 'startTime' | 'minutes', string>>;

export const WORKOUT_IDEAS = ['Walk', 'Run', 'Strength', 'Stretch', 'Yoga', 'Swim', 'Bike'];

export function newWorkoutDraft(now: Date): WorkoutDraft {
  const start = nextStart(now, 7, now);
  return { title: '', date: toDateText(start), startTime: formatTime(`${start.getHours()}:00`), minutes: '30', done: false };
}

export function workoutToDraft(workout: Workout): WorkoutDraft {
  const start = new Date(workout.startsAt);
  return {
    title: workout.title,
    date: toDateText(start),
    startTime: formatTime(`${start.getHours()}:${String(start.getMinutes()).padStart(2, '0')}`),
    minutes: String(workoutMinutes(workout)),
    done: !!workout.doneAt,
  };
}

export function validateWorkoutDraft(draft: WorkoutDraft): WorkoutDraftErrors {
  const errors: WorkoutDraftErrors = {};
  const title = draft.title.trim();
  if (!title) errors.title = 'Say what you’ll do, for example Walk.';
  else if (title.length > 80) errors.title = 'Keep it under 80 characters.';
  if (!parseDate(draft.date)) errors.date = 'Pick a date.';
  if (!parseTime(draft.startTime)) errors.startTime = 'Pick a time.';
  const minutes = Number(draft.minutes);
  if (!Number.isInteger(minutes) || minutes < 5 || minutes > 480) errors.minutes = 'Enter 5 to 480 minutes.';
  return errors;
}

/** Turns a valid draft into a workout, in the phone's time zone. */
export function draftToWorkout(draft: WorkoutDraft, doneBefore: string | null, now: Date): WorkoutInput {
  const day = parseDate(draft.date)!;
  const [h, m] = parseTime(draft.startTime)!.split(':').map(Number);
  const start = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
  return {
    title: draft.title.trim(),
    startsAt: start.toISOString(),
    endsAt: new Date(start.getTime() + Number(draft.minutes) * 60_000).toISOString(),
    doneAt: draft.done ? (doneBefore ?? now.toISOString()) : null,
  };
}
