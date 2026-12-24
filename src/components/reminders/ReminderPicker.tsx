import { useState } from 'react';

import { AppText, Button, Card, ChoiceChips, ErrorText } from '@/components/ui';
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

/** What a form saves: the plan's reminder, and the maker's own when they aren't on the plan. */
export interface PlanReminderChoice {
  /** Null leaves it to the usual rule: on for one-off plans, off for repeating ones. */
  shared: ReminderSetting | null;
  mine: ReminderSetting | null;
}

/** State for the reminder in the event, activity and task forms, which everyone on the plan starts with. */
export function usePlanReminder(plan: {
  isNew?: boolean;
  saved?: ReminderSetting | null;
  repeats: boolean;
  mine(meId: string): boolean;
}) {
  const me = useMyHousehold().data?.me;
  const { ask } = useNotifyPermission();
  const [meToo, setMeToo] = useState(true);
  const state = useReminderDraft(reminderToDraft(sharedReminder({ reminder: plan.saved, repeats: plan.repeats }), null));
  const onPlan = !!me && plan.mine(me.id);
  // On a plan that exists, people change their own reminder on its own card.
  const offerMeToo = !!plan.isNew && !!me && !onPlan && state.draft.enabled;
  return {
    ...state,
    offerMeToo,
    meToo,
    setMeToo,
    /** What to save. Asks to notify if this person gets the reminder. `hasTime` is false when there's no time to count from. */
    take: (hasTime = true): PlanReminderChoice => {
      const shared = state.touched && hasTime ? draftToReminder(state.touched) : (plan.saved ?? null);
      const mine = offerMeToo && meToo && hasTime ? draftToReminder(state.draft) : null;
      if (hasTime && state.draft.enabled && (onPlan || mine) && me?.remindersEnabled) ask().catch(() => undefined);
      return { shared, mine };
    },
  };
}

export function PlanReminderPicker({ state }: { state: ReturnType<typeof usePlanReminder> }) {
  const { draft } = state;
  return (
    <>
      <ChoiceChips<'yes' | 'no'>
        label="Send a reminder? Each person can change their own later."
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
    </>
  );
}

interface ReminderCardProps {
  target: ReminderTarget;
  plan: { reminder?: ReminderSetting | null; repeats: boolean; mine(meId: string): boolean };
}

/** The signed-in person's own reminder for a plan, also when they can't change the plan. */
export function ReminderCard({ target, plan }: ReminderCardProps) {
  const theme = useTheme();
  const me = useMyHousehold().data?.me;
  const reminders = useReminders();
  const { status, ask } = useNotifyPermission();
  const save = useSetReminder();
  const usual = me?.reminderMinutes ?? 15;
  const setting =
    findReminder(reminders.data ?? [], target) ??
    startingReminder({ reminder: plan.reminder, repeats: plan.repeats, mine: !!me && plan.mine(me.id) });
  const state = useReminderDraft(reminderToDraft(setting, usual));
  const { draft } = state;

  const note = !me?.remindersEnabled
    ? 'All your activity reminders are off under Me, so this won’t notify you.'
    : status === 'blocked'
      ? 'Notifications for Kinroot are off in your phone’s settings.'
      : status === 'unsupported'
        ? 'Reminders come to the Kinroot phone app, not the web.'
        : null;

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <AppText variant="subtitle">Your reminder</AppText>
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
      {save.error ? <ErrorText variant="body">{errorText(save.error)}</ErrorText> : null}
      <Button
        label="Save my reminder"
        variant="secondary"
        loading={save.isPending}
        onPress={() => {
          if (!state.check()) return;
          if (draft.enabled && me?.remindersEnabled) ask().catch(() => undefined);
          save.mutate({ target, setting: draftToReminder(draft) }, { onSuccess: state.reset });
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
