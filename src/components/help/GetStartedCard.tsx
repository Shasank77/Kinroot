import { router } from 'expo-router';
import { Pressable } from '@/components/ui/Press';
import { SymbolView } from '@/components/ui/SymbolView';
import { View } from 'react-native';

import { AppText, Card, CardTitle, CheckBox } from '@/components/ui';
import { useGetStarted } from '@/data/getStarted';
import type { StartStepId } from '@/domain/getStarted';
import { useTourOn } from '@/lib/tour';
import { useTheme } from '@/theme';

/** Today: the first things to set up in a new household. Gone once each step is done or skipped. */
export function GetStartedCard() {
  const theme = useTheme();
  const { steps, hasJob, skip, hide } = useGetStarted();
  // The tour comes first, and talks about the brief and plans under this card.
  const touring = useTourOn();
  if (steps.length === 0 || touring) return null;

  const open: Record<StartStepId, () => void> = {
    family: () => router.push('/users'),
    work: () => (hasJob ? router.push('/work/new') : router.push('/job/new')),
    event: () => router.push('/event/new'),
    brief: () => router.push('/settings/brief'),
  };

  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <CardTitle icon="start">Get started</CardTitle>
        <SmallButton label="Hide" accessibilityLabel="Hide the Get started list" onPress={hide} />
      </View>
      {steps.map((step) =>
        step.done ? (
          <View
            key={step.id}
            accessible
            accessibilityLabel={`${step.title}, done`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 44 }}>
            <CheckBox on />
            <AppText muted style={{ flex: 1, textDecorationLine: 'line-through' }}>
              {step.title}
            </AppText>
          </View>
        ) : (
          <View key={step.id} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
            <Pressable
              accessibilityRole="button"
              onPress={open[step.id]}
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 56 }}>
              <SymbolView
                name={{ ios: 'arrow.right.circle', android: 'arrow_circle_right', web: 'arrow_circle_right' }}
                tintColor={theme.colours.primary}
                size={24}
              />
              <View style={{ flex: 1 }}>
                <AppText colour={theme.colours.primary}>{step.title}</AppText>
                <AppText variant="caption" muted>
                  {step.text}
                </AppText>
              </View>
            </Pressable>
            <SmallButton label="Skip" accessibilityLabel={`Skip: ${step.title}`} onPress={() => skip(step.id)} />
          </View>
        ),
      )}
    </Card>
  );
}

function SmallButton({ label, accessibilityLabel, onPress }: { label: string; accessibilityLabel: string; onPress(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      style={{ minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center' }}>
      <AppText variant="caption" muted>
        {label}
      </AppText>
    </Pressable>
  );
}
