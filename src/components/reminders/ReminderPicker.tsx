import { useState } from 'react';

import { AppText, Button, Card, CardTitle, ChoiceChips, ErrorText } from '@/components/ui';
import { errorText, useMyHousehold } from '@/data/hooks';
import { useNotifyPermission, useReminders, useSetReminder } from '@/data/reminders';
import {
  draftToReminder,
  findReminder,
  formatMinutes,
  reminderToDraft,
  sharedReminder,
  startingReminder,
  validateReminderDraft,
  type ReminderDraft,
  type ReminderSetting,
  type ReminderTarget,
} from '@/domain/reminders';
import { useTheme } from '@/theme';

import { MinutesChoice } from './MinutesChoice';

/** What the person picked, or `initial` until they touch it. */
function useReminderDraft(initial: ReminderDraft) {
  const [touched, setTouched] = useState<ReminderDraft | null>(null);
  const [error, setError] = useState<string>();
  const draft = touched ?? initial;
  return {
    draft,
    touched,
    error,
    change: (patch: Partial<ReminderDraft>) => {
      setError(undefined);
      setTouched({ ...draft, ...patch });
    },
    check: () => {
      const found = validateReminderDraft(draft);
      setError(found);
      return !found;
    },
    reset: () => setTouched(null),
  };
}

const YES_NO: { value: 'yes' | 'no'; label: string }[] = [
  { value: 'yes', label: 'Yes' },
  { value: 'no', label: 'No' },
];

type Plan = { reminder?: ReminderSetting | null; repeats: boolean; mine(meId: string): boolean };

/** The signed-in person's own reminder for a plan that exists: what they chose, or else what everyone on it starts with. */
function useMyReminder(target: ReminderTarget | undefined, plan: Plan) {
  const me = useMyHousehold().data?.me;
  const reminders = useReminders();
  const setting =
    (target && findReminder(reminders.data ?? [], target)) ??
    startingReminder({ reminder: plan.reminder, repeats: plan.repeats, mine: !!me && plan.mine(me.id) });
  return useReminderDraft(reminderToDraft(setting, me?.reminderMinutes ?? 15));
}

function MyReminderFields({ state }: { state: ReturnType<typeof useMyReminder> }) {
  const me = useMyHousehold().data?.me;
  const { status } = useNotifyPermission();
  const usual = me?.reminderMinutes ?? 15;
  const { draft } = state;
  const note = !me?.remindersEnabled
    ? 'All your activity reminders are off under Me, so this won’t notify you.'
    : status === 'blocked'
      ? 'Notifications for Kinroot are off in your phone’s settings.'
      : status === 'unsupported'
        ? 'Reminders come to the Kinroot phone app, not the web.'
        : null;
  return (
    <>
      <ChoiceChips<'yes' | 'no'>
        label="Remind me? This changes only yours."
        value={draft.enabled ? 'yes' : 'no'}
        onChange={(value) => state.change({ enabled: value === 'yes' })}
        options={YES_NO}
      />
      {draft.enabled ? (
        <MinutesChoice
          label="How long before?"
          value={draft}
          usualLabel={`Usual (${formatMinutes(usual)})`}
          hideMinutes={usual}
          error={state.error}
          onChange={state.change}
        />
      ) : null}
      {draft.enabled && note ? (
        <AppText variant="caption" muted>
          {note}
        </AppText>
      ) : null}
    </>
  );
}

/** What a form saves: the plan's reminder, and the person's own when they chose one. */
export interface PlanReminderChoice {
  /** Null leaves it to the usual rule: on for one-off plans, off for repeating ones. */
  shared: ReminderSetting | null;
  mine: ReminderSetting | null;
}

/**
 * State for the reminders in the event, activity and task forms: the one everyone on the plan starts
 * with, and on a plan that exists (`target`) the person's own, so one Save covers the whole page.
 */
export function usePlanReminder(plan: {
  isNew?: boolean;
  target?: ReminderTarget;
  saved?: ReminderSetting | null;
  repeats: boolean;
  mine(meId: string): boolean;
}) {
  const me = useMyHousehold().data?.me;
  const { ask } = useNotifyPermission();
  const [meToo, setMeToo] = useState(true);
  const state = useReminderDraft(reminderToDraft(sharedReminder({ reminder: plan.saved, repeats: plan.repeats }), null));
  const own = useMyReminder(plan.target, { reminder: plan.saved, repeats: plan.repeats, mine: plan.mine });
  const onPlan = !!me && plan.mine(me.id);
  const offerMeToo = !!plan.isNew && !!me && !onPlan && state.draft.enabled;
  return {
    ...state,
    own: plan.target ? own : null,
    offerMeToo,
    meToo,
    setMeToo,
    /** What the person changed, for asking before they leave without saving. */
    edits: [state.touched, own.touched],
    check: () => {
      const sharedOk = state.check();
      return (!plan.target || own.check()) && sharedOk;
    },
    /** What to save. Asks to notify if this person gets the reminder. `hasTime` is false when there's no time to count from. */
    take: (hasTime = true): PlanReminderChoice => {
      const shared = state.touched && hasTime ? draftToReminder(state.touched) : (plan.saved ?? null);
      const mine = !hasTime
        ? null
        : plan.target
          ? own.touched && draftToReminder(own.touched)
          : offerMeToo && meToo
            ? draftToReminder(state.draft)
            : null;
      const willRemind = plan.target ? !!mine?.enabled : state.draft.enabled && (onPlan || !!mine);
      if (hasTime && willRemind && me?.remindersEnabled) ask().catch(() => undefined);
      return { shared, mine };
    },
  };
}

/** Put this as the `saved` values of useUnsavedGuard next to `edits`. */
export const NO_REMINDER_EDITS = [null, null];

/** What the reminder is set to, for a form that keeps it folded away. */
export function reminderSummary({ draft }: ReturnType<typeof usePlanReminder>): string {
  if (!draft.enabled) return 'No reminder';
  return draft.choice === 'usual' ? 'Reminder on' : draft.choice === 'custom' ? 'Reminder at your own time' : `Reminder ${formatMinutes(Number(draft.choice))} before`;
}

/** Something in the reminder needs fixing, so it can't stay folded away. */
export function reminderHasError(state: ReturnType<typeof usePlanReminder>): boolean {
  return !!state.error || !!state.own?.error;
}

export function PlanReminderPicker({ state }: { state: ReturnType<typeof usePlanReminder> }) {
  const { draft, own } = state;
  return (
    <>
      <ChoiceChips<'yes' | 'no'>
        label={own ? 'Remind everyone on it? Each person can change their own.' : 'Send a reminder? Each person can change their own later.'}
        value={draft.enabled ? 'yes' : 'no'}
        onChange={(value) => state.change({ enabled: value === 'yes' })}
        options={YES_NO}
      />
      {draft.enabled ? (
        <MinutesChoice label="How long before?" value={draft} usualLabel="Each person’s usual" error={state.error} onChange={state.change} />
      ) : null}
      {state.offerMeToo ? (
        <ChoiceChips<'yes' | 'no'>
          label="You’re not on this one. Remind you too?"
          value={state.meToo ? 'yes' : 'no'}
          onChange={(value) => state.setMeToo(value === 'yes')}
          options={YES_NO}
        />
      ) : null}
      {own ? <MyReminderFields state={own} /> : null}
    </>
  );
}

/** The signed-in person's own reminder, for a plan they can't change. */
export function ReminderCard({ target, plan }: { target: ReminderTarget; plan: Plan }) {
  const theme = useTheme();
  const me = useMyHousehold().data?.me;
  const { ask } = useNotifyPermission();
  const save = useSetReminder();
  const state = useMyReminder(target, plan);

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <CardTitle>Your reminder</CardTitle>
      <MyReminderFields state={state} />
      {save.error ? <ErrorText variant="body">{errorText(save.error)}</ErrorText> : null}
      <Button
        label="Save my reminder"
        variant="secondary"
        loading={save.isPending}
        onPress={() => {
          if (!state.check()) return;
          if (state.draft.enabled && me?.remindersEnabled) ask().catch(() => undefined);
          save.mutate({ target, setting: draftToReminder(state.draft) }, { onSuccess: state.reset });
        }}
      />
      {save.isSuccess && !state.touched ? (
        <AppText variant="caption" colour={theme.colours.primary}>
          Saved.
        </AppText>
      ) : null}
    </Card>
  );
}
