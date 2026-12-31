import { View } from 'react-native';

import { AppText, SymbolView } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { monthlyEquivalent, perPersonPrice, priceFigure, yearlySaving, PLANS, type BillingPeriod, type PlanId } from '@/domain/plans';
import { textOn, useTheme } from '@/theme';

interface PriceCardsProps {
  id: PlanId;
  currency: 'USD' | 'AUD';
  period: BillingPeriod;
  onChange(period: BillingPeriod): void;
}

/** A plan's monthly and yearly price side by side. The chosen one is what its button subscribes to. */
export function PriceCards({ id, currency, period, onChange }: PriceCardsProps) {
  const theme = useTheme();
  const saving = yearlySaving(id, currency);
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={`How to pay for ${PLANS[id].name}`} style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
      {(['month', 'year'] as const).map((option) => {
        const on = option === period;
        const tile = theme.colours.tiles.mint;
        const muted = on ? tile.muted : theme.colours.textMuted;
        const name = option === 'month' ? 'Monthly' : 'Yearly';
        const price = priceFigure(id, currency, option);
        const note = option === 'month' ? 'each month' : monthlyEquivalent(id, currency);
        const badge = option === 'year' && saving > 0 ? `Save ${saving}%` : null;
        const perPerson = perPersonPrice(id, currency, option);
        return (
          <Pressable
            key={option}
            accessibilityRole="radio"
            aria-checked={on}
            accessibilityLabel={[name, price, note, badge, perPerson].filter(Boolean).join(', ')}
            onPress={() => onChange(option)}
            style={{
              flex: 1,
              minWidth: 0,
              gap: 2,
              padding: theme.spacing.md,
              borderRadius: theme.radii.lg,
              borderWidth: 2,
              borderColor: on ? theme.colours.primary : theme.colours.border,
              backgroundColor: on ? tile.fill : theme.colours.surface,
            }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: 20 }}>
              <AppText variant="caption" colour={muted}>
                {name}
              </AppText>
              {on ? <SymbolView name={{ ios: 'checkmark.circle', android: 'task_alt', web: 'task_alt' }} tintColor={theme.colours.primary} size={20} /> : null}
            </View>
            <AppText variant="title" colour={on ? tile.text : undefined}>
              {price}
            </AppText>
            <AppText variant="caption" colour={muted}>
              {note}
            </AppText>
            {perPerson ? (
              <AppText variant="caption" colour={muted}>
                {perPerson}
              </AppText>
            ) : null}
            {badge ? (
              <View style={{ alignSelf: 'flex-start', marginTop: theme.spacing.xs, paddingHorizontal: theme.spacing.sm, paddingVertical: 2, borderRadius: theme.radii.pill, backgroundColor: theme.colours.accent }}>
                <AppText variant="caption" colour={textOn(theme.colours.accent)}>
                  {badge}
                </AppText>
              </View>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}
