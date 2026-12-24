import { useState } from 'react';
import { View } from 'react-native';

import { AppText, Button, Card, CardTitle, ChoiceChips, ColourPicker, DateField, ErrorText, TextField, TimeField } from '@/components/ui';
import { currencySymbol } from '@/domain/moneySettings';
import { PAY_TYPE_LABELS, type PayType } from '@/domain/work';
import {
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
  const rateField = (key: keyof RatesDraft, label: string, placeholder = '1.5') => (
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
        label="Is this an employer or a client?"
        value={draft.kind}
        onChange={(kind) => update({ kind })}
        options={[
          { value: 'employer', label: 'Employer' },
          { value: 'client', label: 'Client' },
        ]}
      />
      <TextField
        label={draft.kind === 'client' ? 'Client name' : 'Employer name'}
        value={draft.name}
        onChangeText={(name) => update({ name })}
        error={errors.name}
      />
      <ChoiceChips
        label="How you're paid"
        value={draft.payType}
        onChange={(payType) => update({ payType })}
        options={(Object.keys(PAY_TYPE_LABELS) as PayType[]).map((value) => ({ value, label: PAY_TYPE_LABELS[value] }))}
      />
      <TextField
        label={`${rateLabel[draft.payType]} (${currencySymbol(draft.currency).trim()})`}
        value={draft.baseRate}
        onChangeText={(baseRate) => update({ baseRate })}
        keyboardType="decimal-pad"
        placeholder="0.00"
        error={errors.baseRate}
      />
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
          <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
            <View style={{ flex: 1 }}>{rateField('night', 'Night', '1.15')}</View>
            <View style={{ flex: 1 }}>{rateField('overtime', 'Overtime', '1.5')}</View>
          </View>
          <View style={{ flexDirection: 'row', gap: theme.spacing.md }}>
            <View style={{ flex: 1 }}>
              <TimeField label="Night starts" value={rates.nightStart} onChange={(nightStart) => updateRates({ nightStart })} error={rateErrors.nightStart} />
            </View>
            <View style={{ flex: 1 }}>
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
        label="A day a pay period starts (optional)"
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
