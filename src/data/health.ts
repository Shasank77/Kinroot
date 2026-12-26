/** My Health data: loaded and saved only for the signed-in adult. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo } from 'react';

import { toDateText } from '@/domain/eventInput';
import {
  busyTimes,
  helpingTimes,
  sleepWindows,
  type EnergyLevel,
  type Habit,
  type HealthDay,
  type HealthSettings,
  type Interval,
  type SleepWindow,
  type WorkoutInput,
} from '@/domain/health';
import { routinesForDay } from '@/domain/family';
import { NO_PHONE_HEALTH, type PhoneHealthChoices } from '@/domain/phoneHealth';
import { planIncludes } from '@/domain/plans';
import { addDays } from '@/domain/recurrence';
import type { TimelineItem } from '@/domain/timeline';
import { workedOnly } from '@/domain/work';
import { tickFeel } from '@/lib/haptics';
import { clearPhoneHealthChoices, loadPhoneHealthChoices, phoneHealth, savePhoneHealthChoices } from '@/lib/phoneHealth';
import { FROM_FORM } from '@/lib/offlineSaves';
import { useToday } from '@/lib/useNow';

import { useMyHousehold, useMyPlan, useRoutines, useWorkEntries } from './hooks';
import { useRepo } from './RepoProvider';

/** How many nights ahead sleep is worked out, for muting. */
const NIGHTS = 14;
const NONE: Interval[] = [];
const PHONE_CHOICES_KEY = ['phone', 'health', 'choices'];
/** How often steps are read again while the tab is open. */
const PHONE_REFRESH = 5 * 60_000;

/** Null until the person turns My Health on. */
export function useHealthSettings() {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({
    queryKey: ['health', 'settings', me?.id],
    queryFn: () => repo.getHealthSettings(me!.id),
    enabled: me?.kind === 'adult',
  });
}

export function useSaveHealthSettings() {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const client = useQueryClient();
  const key = ['health', 'settings', mine?.me.id];
  return useMutation({
    mutationFn: (settings: HealthSettings) => repo.saveHealthSettings(mine!.household.id, mine!.me.id, settings),
    // One at a time, so quick changes save in the order they were made.
    scope: { id: 'health-settings' },
    onSuccess: (_data, settings) => {
      client.setQueryData(key, settings);
      return client.invalidateQueries({ queryKey: ['health'] });
    },
  });
}

export function useDeleteHealthData() {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  const client = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      // First, so nothing from the phone is added again afterwards.
      await clearPhoneHealthChoices();
      await repo.deleteHealthData(me!.id);
    },
    onSuccess: () => {
      // Drop it from this phone's saved copy too.
      client.removeQueries({ queryKey: ['health'] });
      client.setQueryData(PHONE_CHOICES_KEY, NO_PHONE_HEALTH);
      client.invalidateQueries({ queryKey: ['challenges'] });
      return client.invalidateQueries({ queryKey: ['health'] });
    },
  });
}

export function useWorkouts(from: Date, to: Date) {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({
    queryKey: ['health', 'workouts', me?.id, from.getTime(), to.getTime()],
    queryFn: () => repo.listWorkouts(me!.id, from, to),
    enabled: me?.kind === 'adult',
  });
}

export function useWorkout(id: string | undefined) {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({
    queryKey: ['health', 'workout', me?.id, id],
    queryFn: () => repo.getWorkout(id!),
    enabled: !!me && !!id,
  });
}

export function useSaveWorkout() {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const client = useQueryClient();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: ({ id, input }: { id?: string; input: WorkoutInput }) =>
      repo.saveWorkout(mine!.household.id, mine!.me.id, id ?? null, input),
    onSuccess: () => client.invalidateQueries({ queryKey: ['health'] }),
  });
}

export function useDeleteWorkout() {
  const repo = useRepo();
  const client = useQueryClient();
  return useMutation({
    meta: FROM_FORM,
    mutationFn: (id: string) => repo.deleteWorkout(id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['health'] }),
  });
}

/** The energy tap and habits for one day, with taps shown straight away. */
export function useHealthDay(day: Date) {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const client = useQueryClient();
  const date = toDateText(day);
  const key = ['health', 'day', mine?.me.id, date];
  const query = useQuery({
    queryKey: key,
    queryFn: () => repo.getHealthDay(mine!.me.id, date),
    enabled: mine?.me.kind === 'adult',
  });

  const change = async (next: (day: HealthDay) => HealthDay) => {
    await client.cancelQueries({ queryKey: key });
    client.setQueryData<HealthDay>(key, (old) => next(old ?? { energy: null, habits: [] }));
  };
  // Also after a failure, so the screen goes back to what is saved.
  const onSettled = () => client.invalidateQueries({ queryKey: key });
  const scope = { id: 'health-day' };

  const energy = useMutation({
    mutationFn: (level: EnergyLevel) => repo.setEnergy(mine!.household.id, mine!.me.id, date, level),
    onMutate: (level) => change((d) => ({ ...d, energy: level })),
    onSettled,
    scope,
  });
  const habit = useMutation({
    mutationFn: ({ habit: h, done }: { habit: Habit; done: boolean }) => repo.setHabit(mine!.household.id, mine!.me.id, date, h, done),
    onMutate: ({ habit: h, done }) => {
      if (done) tickFeel();
      return change((d) => ({ ...d, habits: done ? [...d.habits.filter((x) => x !== h), h] : d.habits.filter((x) => x !== h) }));
    },
    onSettled,
    scope,
  });
  return { day: query.data, error: query.error ?? energy.error ?? habit.error, energy, habit };
}

/** Sleep windows from last night on, around the person's own work. Undefined while loading. */
export function useSleepWindows(settings: HealthSettings | null | undefined): SleepWindow[] | undefined {
  const from = addDays(useToday(), -1);
  const fromTime = from.getTime();
  const work = useWorkEntries(addDays(from, -1), addDays(from, NIGHTS + 2)).data;
  return useMemo(() => {
    if (!settings || !work) return undefined;
    return sleepWindows(
      new Date(fromTime),
      NIGHTS,
      workedOnly(work).map((w) => ({ start: new Date(w.startsAt), end: new Date(w.endsAt) })),
      settings,
    );
  }, [settings, work, fromTime]);
}

/**
 * When alerts are held back: the coming sleep windows if muting is on,
 * otherwise none. Undefined while loading.
 */
export function useQuietWindows(): Interval[] | undefined {
  const me = useMyHousehold().data?.me;
  const settings = useHealthSettings();
  const plan = useMyPlan().data ?? 'free';
  const windows = useSleepWindows(settings.data);
  if (!me) return undefined;
  if (me.kind !== 'adult') return NONE;
  // Reminders still go out if health settings can't be read.
  if (settings.isError || settings.data === null) return NONE;
  if (!settings.data) return undefined;
  if (!settings.data.muteWhileAsleep || !planIncludes(plan, 'plus')) return NONE;
  return windows;
}

/** Keeps the server's copy of the quiet times in step with shifts and settings. Mounted once, in the tabs layout. */
export function useSyncQuietWindows(): void {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  const on = !!useHealthSettings().data;
  const windows = useQuietWindows();
  const signature = on && me && windows ? `${me.id}|${windows.map((w) => `${w.start.getTime()}-${w.end.getTime()}`).join(',')}` : undefined;
  useEffect(() => {
    if (signature === undefined || !me || !windows) return;
    repo.saveQuietWindows(me.id, windows).catch(() => {
      // Tried again the next time the app opens.
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
}

/** The person's busy times across the days, from the timeline and the routine steps they help with. */
export function useBusyTimes(items: TimelineItem[] | undefined, from: Date, days: number): Interval[] | undefined {
  const me = useMyHousehold().data?.me;
  const routines = useRoutines().data;
  if (!me || !items || !routines) return undefined;
  const helping = Array.from({ length: days }, (_, i) => addDays(from, i)).flatMap((day) =>
    helpingTimes(day, routinesForDay(routines, day).flatMap((r) => r.items), me.id),
  );
  return [...busyTimes(items, me.id), ...helping];
}

/** Whether this phone has Apple Health or Health Connect to read. */
export function useHealthStore() {
  return useQuery({ queryKey: ['phone', 'health', 'store'], queryFn: () => phoneHealth.store() });
}

export function usePhoneHealthChoices() {
  return useQuery({ queryKey: PHONE_CHOICES_KEY, queryFn: loadPhoneHealthChoices });
}

/** Saves on this phone only. */
export function useSavePhoneHealthChoices() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (patch: Partial<PhoneHealthChoices>) => {
      const next = { ...(await loadPhoneHealthChoices()), ...patch };
      await savePhoneHealthChoices(next);
      return next;
    },
    onSuccess: (next) => {
      client.setQueryData(PHONE_CHOICES_KEY, next);
      return client.invalidateQueries({ queryKey: ['phone', 'health', 'day'] });
    },
  });
}

/** Steps, sleep and active minutes for a day, read on the phone and never saved. Part of Pro, and off until turned on. */
export function usePhoneHealthDay(day: Date, wanted = true) {
  const plan = useMyPlan().data;
  const choices = usePhoneHealthChoices().data;
  const settings = useHealthSettings().data;
  const on = wanted && !!choices?.enabled && !!settings && planIncludes(plan ?? 'free', 'pro');
  const query = useQuery({
    queryKey: ['phone', 'health', 'day', toDateText(day)],
    queryFn: () => phoneHealth.read(day),
    enabled: on,
    refetchInterval: PHONE_REFRESH,
  });
  const loading = !plan || !choices || settings === undefined || (on && !query.data);
  return { on, loading, day: on ? query.data : undefined };
}
