import { router, useIsFocused, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, type ComponentRef } from 'react';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Button } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useMyHousehold } from '@/data/hooks';
import { isPrimaryHolder, type TabName } from '@/domain/access';
import { tourSteps } from '@/domain/tour';
import { announce } from '@/lib/announce';
import { endTour, useTourOn } from '@/lib/tour';
import { useTheme } from '@/theme';

const hrefOf = (tab: TabName): Href => (tab === 'index' ? '/' : `/${tab}`);

/** The quick tour: walks through the real tabs. Sits above the open tab's page, so it covers nothing it talks about. */
export function TourCard() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const on = useTourOn();
  const focused = useIsFocused();
  const path = usePathname();
  const card = useRef<ComponentRef<typeof View>>(null);
  const mine = useMyHousehold().data;
  const steps = tourSteps(mine?.me, isPrimaryHolder(mine?.household, mine?.me));
  // The open tab decides the step, so tapping the tab bar moves the tour along too.
  const at = steps.findIndex((step) => hrefOf(step.tab) === path);
  const step = on && focused && mine ? steps[at] : undefined;
  const said = step ? `${step.title}. ${step.text}` : null;

  useEffect(() => {
    if (said) announce(said);
  }, [said]);

  // On the web, start the keyboard at the card, and let Escape end the tour.
  const showing = !!step;
  useEffect(() => {
    if (Platform.OS !== 'web' || !showing) return;
    card.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') endTour();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [showing]);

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
        alignItems: 'center',
        paddingTop: insets.top + theme.spacing.md,
        paddingHorizontal: theme.spacing.lg,
        backgroundColor: theme.colours.background,
      }}>
      <View
        ref={card}
        tabIndex={-1}
        role="region"
        aria-label="Quick tour"
        style={{
          width: '100%',
          maxWidth: 688,
          gap: theme.spacing.xs,
          paddingHorizontal: theme.spacing.lg,
          paddingTop: theme.spacing.xs,
          paddingBottom: theme.spacing.md,
          borderRadius: theme.radii.lg,
          borderWidth: 2,
          borderColor: theme.colours.primary,
          backgroundColor: theme.colours.surface,
          // Its border already marks it, and it isn't something to press.
          outlineWidth: 0,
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
