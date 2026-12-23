import { AppText, Card, ChoiceChips } from '@/components/ui';
import { errorText, useMoney, useSaveMoneySettings } from '@/data/hooks';
import { COUNTRIES, countryCurrency, CURRENCIES, currencySymbol, OTHER_COUNTRY } from '@/domain/moneySettings';
import { useTheme } from '@/theme';

/** Me tab: the country, which decides the income view, and the currency money shows in. */
export function LocationCard() {
  const theme = useTheme();
  const { country, currency, settings } = useMoney();
  const save = useSaveMoneySettings();
  if (!settings) return null;

  return (
    <Card style={{ gap: theme.spacing.md }}>
      <AppText variant="subtitle">Location and currency</AppText>
      <ChoiceChips
        label="Where do you live and pay tax?"
        value={country}
        // A new location brings its own currency; somewhere unlisted keeps the current one.
        onChange={(next) => save.mutate({ country: next, currency: countryCurrency(next) ?? currency })}
        options={[...COUNTRIES.map((c) => ({ value: c.code, label: c.label })), { value: OTHER_COUNTRY, label: 'Somewhere else' }]}
      />
      <AppText variant="caption" muted>
        Australia and the United States show gross income, taxable income and income after tax. Everywhere else shows gross
        income only for now.
      </AppText>
      <ChoiceChips
        label="Currency"
        value={currency}
        onChange={(next) => save.mutate({ currency: next })}
        options={CURRENCIES.map((c) => ({ value: c, label: `${c} (${currencySymbol(c).trim()})` }))}
      />
      <AppText variant="caption" muted>
        This changes the currency shown on your pay. Amounts you’ve entered aren’t converted. These choices are saved on this
        device.
      </AppText>
      {save.error ? <AppText colour={theme.colours.danger}>{errorText(save.error)}</AppText> : null}
    </Card>
  );
}
