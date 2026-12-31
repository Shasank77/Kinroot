import { View } from 'react-native';

import { AppText, Card, CardTitle, ICONS, SymbolView } from '@/components/ui';
import { PLAN_COMPARISON, PLAN_ORDER, PLANS, type PlanId } from '@/domain/plans';
import { useTheme } from '@/theme';

function spoken(value: boolean | string): string {
  if (value === true) return 'included';
  if (value === false) return 'not included';
  return value;
}

/** Every plan side by side, with the one the person has now marked. */
export function PlanComparison({ current }: { current: PlanId }) {
  const theme = useTheme();
  const cell = { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: theme.spacing.sm, paddingHorizontal: 2 } as const;
  const highlight = (id: PlanId) => (id === current ? { backgroundColor: theme.colours.primarySoft } : null);
  return (
    <Card style={{ gap: 0, paddingHorizontal: theme.spacing.md }}>
      <CardTitle style={{ marginBottom: theme.spacing.sm }}>
        Compare plans
      </CardTitle>
      <View style={{ flexDirection: 'row' }}>
        <View style={{ flex: 1.8, paddingRight: theme.spacing.xs }} />
        {PLAN_ORDER.map((id) => (
          <View key={id} style={[cell, highlight(id)]}>
            <AppText variant="caption">{PLANS[id].name}</AppText>
          </View>
        ))}
      </View>
      {PLAN_COMPARISON.map((row) => (
        <View
          key={row.label}
          accessible
          accessibilityLabel={`${row.label}: ${PLAN_ORDER.map((id) => `${PLANS[id].name}, ${spoken(row.values[id])}`).join('; ')}`}
          style={{ flexDirection: 'row', borderTopWidth: 1, borderTopColor: theme.colours.border }}>
          <View style={{ flex: 1.8, justifyContent: 'center', paddingVertical: theme.spacing.sm, paddingRight: theme.spacing.xs }}>
            <AppText variant="caption">{row.label}</AppText>
          </View>
          {PLAN_ORDER.map((id) => {
            const value = row.values[id];
            return (
              <View key={id} style={[cell, highlight(id)]}>
                {value === true ? (
                  <View accessible accessibilityRole="image" accessibilityLabel="Included" style={{ alignItems: 'center' }}>
                    <SymbolView name={ICONS.check} tintColor={id === current ? theme.colours.text : theme.colours.primary} size={18} />
                  </View>
                ) : (
                  <AppText variant="caption" muted={value === false} style={{ textAlign: 'center' }}>
                    {value === false ? '–' : value}
                  </AppText>
                )}
              </View>
            );
          })}
        </View>
      ))}
    </Card>
  );
}
