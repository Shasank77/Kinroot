import { useState } from 'react';
import { Switch, View } from 'react-native';

import { TIME_COLUMN } from '@/components/calendar/TimeRangeFields';
import { AppText, Button, Card, CardTitle, ChoiceChips, ColourPicker, DateField, ErrorText, TextField, TimeField } from '@/components/ui';
import { currencySymbol } from '@/domain/moneySettings';
import { earningsVary, isAppWork, JOB_CHOICE_LABELS, jobChoice, payTypeLabel, type JobChoice, type PayType } from '@/domain/work';
import {
  chooseJob,
  ratesToRules,
  validateJobDraft,
  validateRates,
  type JobDraft,
  type JobDraftErrors,
  type RatesDraft,
  type RatesDraftErrors,
} from '@/domain/workInput';
import { useUnsavedGuard } from '@/lib/leaveForm';
import { useRevealError } from '@/lib/revealError';
import { useTheme } from '@/theme';

interface JobFormProps {
  initial: JobDraft;
  initialRates: RatesDraft;
  submitLabel: string;
  busy?: boolean;
  serverError?: string;
  onSubmit(draft: JobDraft, rates: RatesDraft): void;
}

const rateLabel: Record<PayType, string> = {
  hourly: 'Hourly rate',
  day_rate: 'Day rate',
  fixed_per_job: 'Usual price per job',
};

const nameField: Record<JobChoice, { label: string; placeholder?: string }> = {
  employer: { label: 'Employer name' },
  rideshare: { label: 'App or company', placeholder: 'e.g. Uber or DiDi' },
  delivery: { label: 'App or company', placeholder: 'e.g. DoorDash or Uber Eats' },
  freelance: { label: 'Client or project name' },
  client: { label: 'Client name' },
};

/** Different pay each time is the usual one for app work, so it comes first there. */
const PAY_TYPES: PayType[] = ['hourly', 'day_rate', 'fixed_per_job'];
const APP_PAY_TYPES: PayType[] = ['fixed_per_job', 'hourly', 'day_rate'];

export function JobForm({ initial, initialRates, submitLabel, busy, serverError, onSubmit }: JobFormProps) {
  const theme = useTheme();
  const [draft, setDraft] = useState<JobDraft>(initial);
  const [rates, setRates] = useState<RatesDraft>(initialRates);
  useUnsavedGuard([draft, rates]);
  const revealError = useRevealError();
  const [errors, setErrors] = useState<JobDraftErrors>({});
  const [rateErrors, setRateErrors] = useState<RatesDraftErrors>({});
  // Folded away at first, because many jobs pay one rate.
  const [showRates, setShowRates] = useState(() => ratesToRules(initialRates).length > 0);
  const update = (patch: Partial<JobDraft>) => setDraft((d) => ({ ...d, ...patch }));
  const updateRates = (patch: Partial<RatesDraft>) => setRates((r) => ({ ...r, ...patch }));
  const choice = jobChoice(draft);
  const varies = earningsVary(draft);
  const rateField = (key: Exclude<keyof RatesDraft, 'afternoonOn'>, label: string, placeholder = '1.5') => (
    <TextField
      label={label}
      value={rates[key]}
      onChangeText={(value) => updateRates({ [key]: value })}
      keyboardType="decimal-pad"
      placeholder={`e.g. ${placeholder}`}
      error={rateErrors[key]}
    />
  );

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <ChoiceChips
        label="What kind of work is it?"
        value={choice}
        onChange={(next) => setDraft((d) => chooseJob(d, next))}
        options={(Object.keys(JOB_CHOICE_LABELS) as JobChoice[]).map((value) => ({ value, label: JOB_CHOICE_LABELS[value] }))}
      />
      {isAppWork(draft) ? (
        <AppText variant="caption" muted>
          For work through an app, or for yourself. If a company pays you wages to drive, choose Employer.
        </AppText>
      ) : null}
      <TextField
        label={nameField[choice].label}
        placeholder={nameField[choice].placeholder}
        value={draft.name}
        onChangeText={(name) => update({ name })}
        error={errors.name}
      />
      <ChoiceChips
        label="How you’re paid"
        value={draft.payType}
        onChange={(payType) => update({ payType })}
        options={(isAppWork(draft) ? APP_PAY_TYPES : PAY_TYPES).map((value) => ({ value, label: payTypeLabel({ ...draft, payType: value }) }))}
      />
      {varies ? (
        <AppText variant="caption" muted>
          You enter what you earned each time you log work.
        </AppText>
      ) : (
        <TextField
          label={`${rateLabel[draft.payType]} (${currencySymbol(draft.currency).trim()})`}
          value={draft.baseRate}
          onChangeText={(baseRate) => update({ baseRate })}
          keyboardType="decimal-pad"
          placeholder="0.00"
          error={errors.baseRate}
          hint={draft.payType === 'fixed_per_job' ? 'Leave empty if the price changes each time.' : undefined}
        />
      )}
      {draft.payType === 'hourly' && !showRates ? (
        <Button label="Add extra rates" variant="secondary" onPress={() => setShowRates(true)} />
      ) : null}
      {draft.payType === 'hourly' && showRates ? (
        <View style={{ gap: theme.spacing.md }}>
          <CardTitle>Extra rates (optional)</CardTitle>
          <AppText variant="caption" muted>
            Enter how many times the hourly rate each one pays, for example 1.5. Leave empty if it does not apply. When
            several apply, the highest is used.
          </AppText>
          <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
            <View style={{ flex: 1 }}>{rateField('saturday', 'Saturday', '1.25')}</View>
            <View style={{ flex: 1 }}>{rateField('sunday', 'Sunday', '1.5')}</View>
          </View>
          {rateField('publicHoliday', 'Public holiday', '2.25')}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: theme.spacing.md }}>
            <View style={{ flex: 1 }}>
              <AppText>Afternoon shift loading</AppText>
              <AppText variant="caption" muted>
                Extra pay for the whole shift, Monday to Friday, when it finishes in the evening. Starts at 15%.
              </AppText>
            </View>
            <Switch
              value={rates.afternoonOn}
              onValueChange={(afternoonOn) => updateRates({ afternoonOn })}
              trackColor={{ true: theme.colours.primaryFill, false: theme.colours.outline }}
              accessibilityLabel="Afternoon shift loading"
            />
          </View>
          {rates.afternoonOn ? (
            <>
              {rateField('afternoon', 'Afternoon shift (1.15 is 15% extra)', '1.15')}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
                <View style={TIME_COLUMN}>
                  <TimeField
                    label="Finishes after"
                    value={rates.afternoonAfter}
                    onChange={(afternoonAfter) => updateRates({ afternoonAfter })}
                    error={rateErrors.afternoonAfter}
                  />
                </View>
                <View style={TIME_COLUMN}>
                  <TimeField
                    label="And no later than"
                    value={rates.afternoonBy}
                    onChange={(afternoonBy) => updateRates({ afternoonBy })}
                    error={rateErrors.afternoonBy}
                  />
                </View>
              </View>
              <AppText variant="caption" muted>
                Awards differ on the percentage and the times, so check yours.
              </AppText>
            </>
          ) : null}
          <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
            <View style={{ flex: 1 }}>{rateField('night', 'Night', '1.15')}</View>
            <View style={{ flex: 1 }}>{rateField('overtime', 'Overtime', '1.5')}</View>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.md }}>
            <View style={TIME_COLUMN}>
              <TimeField label="Night starts" value={rates.nightStart} onChange={(nightStart) => updateRates({ nightStart })} error={rateErrors.nightStart} />
            </View>
            <View style={TIME_COLUMN}>
              <TimeField label="Night ends" value={rates.nightEnd} onChange={(nightEnd) => updateRates({ nightEnd })} error={rateErrors.nightEnd} />
            </View>
          </View>
          {rateField('overtimeAfter', 'Overtime starts after how many hours a day?', '8')}
        </View>
      ) : null}
      <ChoiceChips
        label="Pay period"
        value={draft.payCycle}
        onChange={(payCycle) => update({ payCycle })}
        options={[
          { value: 'weekly', label: 'Weekly' },
          { value: 'fortnightly', label: 'Fortnightly' },
          { value: 'monthly', label: 'Monthly' },
        ]}
      />
      <DateField
        label="First day of a pay period (optional)"
        optional
        value={draft.payCycleAnchor}
        onChange={(payCycleAnchor) => update({ payCycleAnchor })}
        error={errors.payCycleAnchor}
        hint="Leave empty for weeks from Monday, or months from the 1st."
      />
      <ColourPicker value={draft.colour} onChange={(colour) => update({ colour })} />
      {serverError ? (
        <ErrorText>
          {serverError}
        </ErrorText>
      ) : null}
      <Button
        label={submitLabel}
        loading={busy}
        onPress={() => {
          const found = validateJobDraft(draft);
          const foundRates = draft.payType === 'hourly' ? validateRates(rates) : {};
          setErrors(found);
          setRateErrors(foundRates);
          if (Object.keys(found).length === 0 && Object.keys(foundRates).length === 0) onSubmit(draft, rates);
          else revealError();
        }}
      />
    </Card>
  );
}
