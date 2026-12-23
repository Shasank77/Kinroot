import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { addDays, startOfDay } from '@/domain/recurrence';
import { planReminders, REMINDER_DAYS, type ReminderSetting, type ReminderTarget } from '@/domain/reminders';
import { useAuth } from '@/lib/auth';
import { askToNotify, notifyStatus, scheduleReminderNotifications, type NotifyStatus } from '@/lib/notifications';

import { useMyHousehold, useTasks, useTimeline } from './hooks';
import { useRepo } from './RepoProvider';

/** What the signed-in person chose for their own reminders. */
export function useReminders() {
  const repo = useRepo();
  const me = useMyHousehold().data?.me;
  return useQuery({
    queryKey: ['reminders', me?.id],
    queryFn: () => repo.listReminders(me!.id),
    enabled: !!me,
  });
}

export function useSetReminder() {
  const repo = useRepo();
  const mine = useMyHousehold().data;
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ target, setting }: { target: ReminderTarget; setting: ReminderSetting }) =>
      repo.setReminder(mine!.household.id, mine!.me.id, target, setting),
    onSuccess: () => client.invalidateQueries({ queryKey: ['reminders'] }),
  });
}

/** Whether this phone lets Kinroot notify, and a way to ask. */
export function useNotifyPermission(): { status: NotifyStatus | undefined; ask(): Promise<void> } {
  const client = useQueryClient();
  // The 'phone' key keeps it out of the offline cache.
  const { data } = useQuery({
    queryKey: ['phone', 'notify-status'],
    queryFn: notifyStatus,
    networkMode: 'always',
    initialData: Platform.OS === 'web' ? ('unsupported' as const) : undefined,
  });
  return {
    status: data,
    ask: async () => {
      client.setQueryData(['phone', 'notify-status'], await askToNotify());
    },
  };
}

/** The activity reminders due on this phone in the coming days, or undefined while loading. */
export function usePlannedReminders(now: Date) {
  const me = useMyHousehold().data?.me;
  const from = startOfDay(now);
  const { items } = useTimeline(from, addDays(from, REMINDER_DAYS));
  const reminders = useReminders().data;
  const tasks = useTasks();
  // The other reminders still work if tasks can't be loaded.
  const taskList = tasks.data ?? (tasks.isError ? [] : undefined);
  if (!me || !items || !reminders || !taskList) return undefined;
  const preferences = { enabled: me.remindersEnabled, usualMinutes: me.reminderMinutes };
  return planReminders(items, { meId: me.id, preferences, reminders }, now, taskList);
}

/** Keeps the phone's activity reminders in step with plans and settings. Mounted once, in the tabs layout. */
export function useReminderNotifications(): void {
  const { sampleMode } = useAuth();
  const client = useQueryClient();
  const [now, setNow] = useState(() => new Date());
  const { status } = useNotifyPermission();
  const planned = usePlannedReminders(now);

  // Coming back to the app moves the two weeks along, and picks up a change
  // to notifications in the phone's own settings.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setNow(new Date());
      client.invalidateQueries({ queryKey: ['phone', 'notify-status'] });
    });
    return () => appState.remove();
  }, [client]);

  const signature = planned && [status, ...planned.map((p) => `${p.identifier}|${p.at.getTime()}|${p.title}|${p.body}`)].join('\n');
  useEffect(() => {
    // Sample plans are made up, so they never notify.
    if (!planned || sampleMode || status !== 'allowed') return;
    scheduleReminderNotifications(planned).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature, sampleMode]);
}
