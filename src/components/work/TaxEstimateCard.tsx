import { useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { AppText, Button, ChoiceChips, Disclosure, ErrorText, TextField } from '@/components/ui';
import { errorText, useMoney, useSaveMoneySettings, useTaxYearPay } from '@/data/hooks';
import { countryCurrency, currencySymbol } from '@/domain/moneySettings';
import {
  estimateTax,
  forecastPay,
  TAX_COUNTRY_LABELS,
  taxCountryOf,
  taxYearFor,
  taxYearLabel,
  US_FILING_LABELS,
  type TaxCountry,
  type TaxDetails,
  type UsFilingStatus,
} from '@/domain/tax';
import { jobChoice } from '@/domain/work';
import { formatMoney, parseMoney } from '@/domain/workInput';
import { useTheme } from '@/theme';

interface TaxEstimateProps {
  /** End of the current week, exclusive. */
  weekEnd: Date;
  /** The week on screen: its pay before tax, and whether some of that is for work still to come. */
  week: { label: string; pay: number; planned: boolean };
  /** The week's pay before tax, for when tax can't be taken off it. Null when there is none. */
  gross: ReactNode;
  /** Small print about the pay. */
  notes: ReactNode;
}

const HOW = 'How this is worked out';
const ONLY_NOTE = 'Taxable income and after-tax income are only available for Australia and the United States for now.';

/** One figure at a time, after tax where that's known, with the working out folded away. */
export function TaxEstimate(props: TaxEstimateProps) {
  const theme = useTheme();
  const { country: place, currency, settings } = useMoney();
  const [editing, setEditing] = useState(false);
  const country = taxCountryOf(place);
  const local = country ? countryCurrency(country)! : null;

  if (!settings) return <AppText muted>Working it out…</AppText>;
  if (!country || currency !== local) {
    return (
      <>
        {props.gross ?? <AppText muted>Log some work to see your income.</AppText>}
        {country && local ? (
          <AppText variant="caption" muted>
            Tax in {TAX_COUNTRY_LABELS[country]} is worked out in {currencySymbol(local)}, but your currency is set to {currency}. Change
            your location or currency in Me to see income after tax.
          </AppText>
        ) : null}
        <Disclosure label={HOW}>
          {props.notes}
          {country ? null : (
            <AppText variant="caption" muted>
              {ONLY_NOTE} You can change your location in Me.
            </AppText>
          )}
        </Disclosure>
      </>
    );
  }
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <Figures {...props} country={country} currency={currency} details={settings} />
      {editing ? (
        <TaxDetailsForm country={country} details={settings} onDone={() => setEditing(false)} />
      ) : (
        <Button label="Change tax details" variant="secondary" onPress={() => setEditing(true)} />
      )}
    </View>
  );
}

interface FiguresProps extends TaxEstimateProps {
  country: TaxCountry;
  currency: string;
  details: TaxDetails;
}

type Period = 'week' | 'year';

function Figures({ country, currency, details, weekEnd, week, gross, notes }: FiguresProps) {
  const theme = useTheme();
  const [period, setPeriod] = useState<Period>('week');
  const now = new Date();
  const year = taxYearFor(now, country);
  const loaded = useTaxYearPay(year.start, weekEnd);
  const money = (amount: number) => formatMoney(Math.round(amount), currency);

  // The pay before tax still shows while the tax can't be worked out.
  const only = (message: ReactNode) => (
    <>
      {gross}
      {message}
      {gross ? <Disclosure label={HOW}>{notes}</Disclosure> : null}
    </>
  );
  if (loaded.error) return only(<ErrorText variant="body">{errorText(loaded.error)}</ErrorText>);
  if (!loaded.data) return only(<AppText muted>Working out your tax…</AppText>);

  const forecast = forecastPay(loaded.data.pays, loaded.data.entries, loaded.data.jobs, year, weekEnd, now);
  if (!forecast && details.otherPay === 0) {
    return only(<AppText muted>Log some work to see your estimated income after tax.</AppText>);
  }
  const estimate = estimateTax(country, forecast?.fullYear ?? { employer: 0, client: 0 }, details, year.startYear);
  const drivesRideshare = loaded.data.jobs.some((j) => jobChoice(j) === 'rideshare');
  const label = taxYearLabel(year.startYear, country);

  return (
    <View style={{ gap: theme.spacing.md }}>
      <ChoiceChips<Period>
        label="Income for"
        hideLabel
        value={period}
        onChange={setPeriod}
        options={[
          { value: 'week', label: week.label },
          { value: 'year', label: 'Tax year' },
        ]}
      />
      {period === 'year' ? (
        <Big value={money(estimate.afterTax)} label={`${label} tax year, after tax`} note={`${money(estimate.pay)} before tax, if you keep working at this pace`} />
      ) : week.pay > 0 ? (
        <Big
          value={money(week.pay * (1 - estimate.averageRate))}
          label={`${week.label}, after tax`}
          note={`${money(week.pay)} before tax${week.planned ? ', planned work included' : ''}`}
        />
      ) : (
        <AppText muted>No paid work in this week yet.</AppText>
      )}
      <AppText variant="caption" muted>
        Estimate only, not tax advice.
      </AppText>
      <Disclosure label={HOW}>
        <AppText variant="caption" muted>
          {TAX_COUNTRY_LABELS[country]}, full {label} tax year, if you keep working at this pace
        </AppText>
        <View style={{ gap: theme.spacing.xs }}>
          <Row label="Income before tax" value={money(estimate.pay)} />
          <Row label="Deductions" value={money(estimate.deductions)} />
          <Row label="Taxable income" value={money(estimate.taxableIncome)} />
          <Row label="Tax" value={money(estimate.tax)} />
          {estimate.parts.length > 1
            ? estimate.parts.map((part) => <Row key={part.label} label={part.label} value={money(part.amount)} small />)
            : null}
          <Row label="Income after tax" value={money(estimate.afterTax)} strong />
        </View>
        <AppText variant="caption" muted>
          Tax is about {Math.round(estimate.averageRate * 100)}% of your income before tax, and the week uses the same share.
          {forecast ? ` Earned so far this tax year, before tax: ${money(forecast.soFar)}.` : ''}
        </AppText>
        {estimate.ratesYear !== year.startYear ? (
          <AppText variant="caption" muted>
            Uses {taxYearLabel(estimate.ratesYear, country)} rates, because {label} rates aren’t in Kinroot yet.
          </AppText>
        ) : null}
        <AppText variant="caption" muted>
          {country === 'AU'
            ? 'For Australian residents, with the low income offset. Leaves out HELP debts, GST, the Medicare levy surcharge, family levy reductions and other offsets.'
            : 'US federal tax only: state and local income tax is not included. Leaves out tax credits and special deductions, such as those for tips, overtime and business income.'}
        </AppText>
        {country === 'AU' && drivesRideshare ? (
          <AppText variant="caption" muted>
            Rideshare drivers in Australia have to register for GST, however much they earn. This estimate doesn’t take GST off your fares.
          </AppText>
        ) : null}
        {notes}
      </Disclosure>
    </View>
  );
}

function Big({ value, label, note }: { value: string; label: string; note?: string }) {
  const theme = useTheme();
  return (
    <View accessible>
      <AppText variant="display" colour={theme.colours.primary}>
        {value}
      </AppText>
      <AppText variant="caption">{label}</AppText>
      {note ? (
        <AppText variant="caption" muted>
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

function Row({ label, value, strong, small }: { label: string; value: string; strong?: boolean; small?: boolean }) {
  const theme = useTheme();
  const variant = small ? 'caption' : strong ? 'subtitle' : 'body';
  return (
    <View accessible style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.md }}>
      <AppText variant={variant} muted={small} style={{ flex: 1, paddingLeft: small ? theme.spacing.md : 0 }}>
        {label}
      </AppText>
      <AppText variant={variant} muted={small} style={theme.figures}>
        {value}
      </AppText>
    </View>
  );
}

function TaxDetailsForm({ country, details, onDone }: { country: TaxCountry; details: TaxDetails; onDone(): void }) {
  const theme = useTheme();
  const save = useSaveMoneySettings();
  const [filing, setFiling] = useState<UsFilingStatus>(details.filing);
  const [otherPay, setOtherPay] = useState(details.otherPay ? String(details.otherPay) : '');
  const [deductions, setDeductions] = useState(details.deductions ? String(details.deductions) : '');
  const [checked, setChecked] = useState(false);
  const bad = (text: string) => text.trim() !== '' && parseMoney(text) === null;
  const amountError = (text: string) => (checked && bad(text) ? 'Enter an amount, for example 1500.' : undefined);

  return (
    <View style={{ gap: theme.spacing.md }}>
      {country === 'US' ? (
        <ChoiceChips<UsFilingStatus>
          label="How do you file?"
          value={filing}
          onChange={setFiling}
          options={(Object.keys(US_FILING_LABELS) as UsFilingStatus[]).map((value) => ({ value, label: US_FILING_LABELS[value] }))}
        />
      ) : null}
          <TextField
            label="Other pay this tax year (optional)"
            value={otherPay}
            onChangeText={setOtherPay}
            keyboardType="decimal-pad"
            placeholder="0"
            error={amountError(otherPay)}
            hint={
              country === 'US'
                ? 'Pay before tax that isn’t logged in Kinroot, such as earlier months. If you file jointly, add your spouse’s pay.'
                : 'Pay before tax that isn’t logged in Kinroot, such as earlier months.'
            }
          />
          <TextField
            label="Deductions this tax year (optional)"
            value={deductions}
            onChangeText={setDeductions}
            keyboardType="decimal-pad"
            placeholder="0"
            error={amountError(deductions)}
            hint={
              country === 'US'
                ? 'The standard deduction is used unless this is higher.'
                : 'If you have wages, the A$1,000 standard deduction is used unless this is higher.'
            }
          />
      <AppText variant="caption" muted>
        These details stay on this device.
      </AppText>
      {save.error ? <ErrorText variant="body">{errorText(save.error)}</ErrorText> : null}
      <Button
        label="Save tax details"
        loading={save.isPending}
        onPress={() => {
          setChecked(true);
          if (bad(otherPay) || bad(deductions)) return;
          save.mutate(
            { filing, otherPay: parseMoney(otherPay) ?? 0, deductions: parseMoney(deductions) ?? 0 },
            { onSuccess: onDone },
          );
        }}
      />
      <Button label="Cancel" variant="secondary" onPress={onDone} />
    </View>
  );
}
