import { router, usePathname, type Href } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';

import { AppText, Button } from '@/components/ui';
import { useMyHousehold } from '@/data/hooks';
import { isPrimaryHolder, type TabName } from '@/domain/access';
import { tourSteps } from '@/domain/tour';
import { announce } from '@/lib/announce';
import { endTour, useTourOn } from '@/lib/tour';
import { useTheme } from '@/theme';

const hrefOf = (tab: TabName): Href => (tab === 'index' ? '/' : `/${tab}`);

/** The quick tour: walks through the real tabs, with a card about the one that's open. */
export function TourCard({ bottom }: { bottom: number }) {
  const theme = useTheme();
  const on = useTourOn();
  const path = usePathname();
  const mine = useMyHousehold().data;
  const steps = tourSteps(mine?.me, isPrimaryHolder(mine?.household, mine?.me));
  // The open tab decides the step, so tapping the tab bar moves the tour along too.
  const at = steps.findIndex((step) => hrefOf(step.tab) === path);
  const step = on && mine ? steps[at] : undefined;
  const said = step ? `${step.title}. ${step.text}` : null;

  useEffect(() => {
    if (said) announce(said);
  }, [said]);

  if (!step) return null;
  const last = at === steps.length - 1;
  const goTo = (index: number) => router.navigate(hrefOf(steps[index].tab));
  const finish = () => {
    endTour();
    router.navigate('/');
  };

  return (
    <View
      style={{
        pointerEvents: 'box-none',
        position: 'absolute',
        left: theme.spacing.md,
        right: theme.spacing.md,
        bottom,
        alignItems: 'center',
      }}>
      <View
        role="region"
        aria-label="Quick tour"
        style={{
          width: '100%',
          maxWidth: 480,
          gap: theme.spacing.sm,
          padding: theme.spacing.lg,
          borderRadius: theme.radii.lg,
          borderWidth: 2,
          borderColor: theme.colours.primary,
          backgroundColor: theme.colours.surface,
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.25)',
        }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <AppText variant="caption" muted>
            Quick tour, {at + 1} of {steps.length}
          </AppText>
          {last ? null : (
            <Pressable
              accessibilityRole="button"
              onPress={endTour}
              style={{ minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
              <AppText variant="caption" colour={theme.colours.primary}>
                Skip tour
              </AppText>
            </Pressable>
          )}
        </View>
        <View aria-live="polite" style={{ gap: theme.spacing.xs }}>
          <AppText variant="title">{step.title}</AppText>
          <AppText>{step.text}</AppText>
        </View>
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm, marginTop: theme.spacing.xs }}>
          {at > 0 ? <Button label="Back" variant="secondary" style={{ flex: 1 }} onPress={() => goTo(at - 1)} /> : null}
          <Button label={last ? 'Done' : 'Next'} style={{ flex: 1 }} onPress={() => (last ? finish() : goTo(at + 1))} />
        </View>
      </View>
    </View>
  );
}
