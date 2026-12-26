import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { TIME_COLUMN } from '@/components/calendar/TimeRangeFields';
import { AppText, Button, Card, ChoiceChips, DateField, DayChips, ErrorText, TextField, TimeField } from '@/components/ui';
import { usePublicHolidays } from '@/data/hooks';
import { endsNextDay } from '@/domain/eventInput';
import { draftToRegularShift, validateRegularShift, type PublicHolidayChoice, type RegularShiftDraft, type RegularShiftErrors } from '@/domain/regularShifts';
import type { Job } from '@/domain/work';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useRevealError } from '@/lib/revealError';
import { useToday } from '@/lib/useNow';
import { useTheme } from '@/theme';

import { RosterFields } from './RosterFields';
import { RosterPreview } from './RosterPreview';

interface RegularShiftFormProps {
  initial: RegularShiftDraft;
  jobs: Job[];
  /** The one being changed, when it's there already. */
  editingId?: string;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: RegularShiftDraft): void;
}

const EVERY = [
  { value: '1', label: 'Every week' },
  { value: '2', label: 'Every 2 weeks' },
  { value: '3', label: 'Every 3 weeks' },
  { value: '4', label: 'Every 4 weeks' },
];

export function RegularShiftForm({ initial, jobs, editingId, submitLabel, busy, serverError, onSubmit }: RegularShiftFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState(initial);
  useUnsavedGuard(draft);
  const revealError = useRevealError();
  const [errors, setErrors] = useState<RegularShiftErrors>({});
  const update = (patch: Partial<RegularShiftDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const job = jobs.find((j) => j.id === draft.jobId);
  const today = useToday();
  // Only asked where Kinroot knows the public holidays, which is Australia for now.
  const knowsHolidays = !!usePublicHolidays(today, today).data?.size;
  const employed = job?.kind === 'employer';
  const holidayChoices: { value: PublicHolidayChoice; label: string }[] = employed
    ? [
        { value: 'work', label: 'I work' },
        { value: 'paid', label: 'Day off, paid' },
        { value: 'unpaid', label: 'Day off, not paid' },
      ]
    : [
        { value: 'work', label: 'I work' },
        { value: 'unpaid', label: 'Day off' },
      ];

  const roster = draft.repeats === 'roster';
  // What would be saved, once a roster has nothing wrong in it.
  const preview = useMemo(() => {
    if (draft.repeats !== 'roster' || Object.keys(validateRegularShift(draft)).length > 0) return null;
    const input = draftToRegularShift(draft, jobs.find((j) => j.id === draft.jobId));
    return input.roster ? { ...input, roster: input.roster } : null;
  }, [draft, jobs]);

  return (
    <>
      <Card style={{ gap: theme.spacing.md }}>
        <AppText muted>
          {editingId
            ? 'Changes count from today. Past shifts, and single shifts you changed yourself, stay as they are.'
            : 'Set your shifts once and Kinroot adds them for you, about a year ahead.'}
        </AppText>
        <ChoiceChips
          label="Job or client"
          value={draft.jobId || null}
          onChange={(jobId) => update({ jobId })}
          options={jobs.map((j) => ({ value: j.id, label: j.name }))}
        />
        {errors.jobId ? <ErrorText>{errors.jobId}</ErrorText> : null}
        <ChoiceChips
          label="How your shifts repeat"
          value={draft.repeats}
          onChange={(repeats) => {
            update({ repeats });
            setErrors({});
          }}
          options={[
            { value: 'weekly', label: 'Same days each week' },
            { value: 'roster', label: 'Rotating roster' },
          ]}
        />
        {roster ? (
          <RosterFields
            draft={draft}
            errors={errors}
            onChange={(patch) => {
              update(patch);
              setErrors((e) => ({ ...e, cycle: undefined, times: undefined }));
            }}
          />
        ) : (
          <>
            <DayChips
              label="Days you work"
              value={draft.days}
              onChange={(days) => {
                update({ days });
                setErrors((e) => ({ ...e, days: undefined }));
              }}
            />
            {errors.days ? <ErrorText>{errors.days}</ErrorText> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
              <View style={TIME_COLUMN}>
                <TimeField label="Starts" value={draft.startTime} onChange={(startTime) => update({ startTime })} error={errors.startTime} />
              </View>
              <View style={TIME_COLUMN}>
                <TimeField
                  label="Ends"
                  value={draft.endTime}
                  onChange={(endTime) => update({ endTime })}
                  error={errors.endTime}
                  hint={endsNextDay(draft.startTime, draft.endTime) ? 'Ends the next day.' : undefined}
                />
              </View>
            </View>
            <AppText variant="caption" muted>
              Different times on some days? Save these, then add another set for those days.
            </AppText>
          </>
        )}
        <TextField
          label="Unpaid break (minutes)"
          value={draft.breakMinutes}
          onChangeText={(breakMinutes) => update({ breakMinutes: breakMinutes.replace(/\D/g, '') })}
          keyboardType="number-pad"
          error={errors.breakMinutes}
        />
        {roster ? null : (
          <ChoiceChips label="How often" value={draft.everyWeeks} onChange={(everyWeeks) => update({ everyWeeks })} options={EVERY} />
        )}
        <DateField
          label={roster ? 'Day 1 of the roster' : 'First day'}
          value={draft.startsOn}
          onChange={(startsOn) => update({ startsOn })}
          error={errors.startsOn}
          hint={roster ? 'The pattern repeats from here. Partway through already? Pick the day this rotation started.' : draft.everyWeeks === '1' ? undefined : 'Pick a day in a week you work. The weeks count from there.'}
        />
        <DateField
          label="Last day (optional)"
          optional
          value={draft.endsOn}
          onChange={(endsOn) => update({ endsOn })}
          error={errors.endsOn}
          hint="Leave empty if it keeps going."
        />
        {knowsHolidays ? (
          <ChoiceChips
            label="On public holidays"
            value={!employed && draft.publicHolidays === 'paid' ? 'unpaid' : draft.publicHolidays}
            onChange={(publicHolidays) => update({ publicHolidays })}
            options={holidayChoices}
          />
        ) : null}
      </Card>
      {preview && job ? <RosterPreview input={preview} job={job} shiftId={editingId} /> : null}
      <View style={{ gap: theme.spacing.md }}>
        {serverError ? <ErrorText>{serverError}</ErrorText> : null}
        <Button
          label={submitLabel}
          loading={busy}
          onPress={() => {
            const found = validateRegularShift(draft);
            setErrors(found);
            if (Object.keys(found).length > 0) revealError();
            else onSubmit(draft);
          }}
        />
      </View>
    </>
  );
}
