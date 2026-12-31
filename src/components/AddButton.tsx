import { router, useFocusEffect } from 'expo-router';
import { SymbolView, type SymbolViewProps } from '@/components/ui/SymbolView';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, Platform, Pressable as Backdrop, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import { useJobs, useMyHousehold } from '@/data/hooks';
import { can, isPrimaryHolder, visibleTabs } from '@/domain/access';
import { COLUMNS_WIDTH } from '@/components/ui/Screen';
import { useTheme } from '@/theme';
import { useWide } from '@/theme/useWide';

interface Choice {
  label: string;
  icon: SymbolViewProps['name'];
  open(): void;
}

/** The plus button on Today, Work and Family: adds anything this person may add. `date` is the day on screen, and `memberId` whose plans. */
export function AddButton({ date, memberId }: { date?: string; memberId?: string }) {
  const theme = useTheme();
  const wide = useWide();
  const mine = useMyHousehold().data;
  const me = mine?.me;
  const jobs = useJobs().data;
  const [open, setOpen] = useState(false);
  const button = useRef<ComponentRef<typeof Pressable>>(null);
  const first = useRef<ComponentRef<typeof Pressable>>(null);
  const menu = useRef<ComponentRef<typeof View>>(null);
  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  // Closed again when the person comes back to the page.
  useFocusEffect(useCallback(() => () => setOpen(false), []));

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setOpen(false);
      return true;
    });
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      button.current?.focus();
    };
    // Tabbing on past the menu closes it, or it would cover what is focused next.
    const onFocus = (event: FocusEvent) => {
      const area = menu.current as unknown as HTMLElement | null;
      if (area && !area.contains(event.target as Node)) setOpen(false);
    };
    if (Platform.OS === 'web') {
      document.addEventListener('keydown', onKey);
      document.addEventListener('focusin', onFocus);
    }
    return () => {
      back.remove();
      if (Platform.OS === 'web') {
        document.removeEventListener('keydown', onKey);
        document.removeEventListener('focusin', onFocus);
      }
    };
  }, [open]);

  if (!me) return null;

  const params = date ? { date } : {};
  const works = me.kind === 'adult' && visibleTabs(me, isPrimaryHolder(mine.household, me)).has('work');
  const choices: Choice[] = [];
  if (can(me, 'calendar', 'edit')) {
    choices.push({ label: 'Event', icon: { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' }, open: () => router.push({ pathname: '/event/new', params }) });
  }
  if (works && jobs) {
    choices.push(
      jobs.length > 0
        ? { label: 'Shift or work', icon: { ios: 'briefcase', android: 'work', web: 'work' }, open: () => router.push({ pathname: '/work/new', params }) }
        : { label: 'Job, to add shifts to', icon: { ios: 'briefcase', android: 'work', web: 'work' }, open: () => router.push('/job/new') },
    );
  }
  choices.push({ label: 'Task', icon: { ios: 'checkmark.circle', android: 'task_alt', web: 'task_alt' }, open: () => router.push({ pathname: '/task/new', params: memberId ? { memberId } : {} }) });
  if (can(me, 'schedules', 'edit')) {
    choices.push({ label: 'Activity', icon: { ios: 'figure.run', android: 'directions_run', web: 'directions_run' }, open: () => router.push('/activity/new') });
  }
  if (can(me, 'shopping', 'edit')) {
    choices.push({ label: 'Shopping item', icon: { ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' }, open: () => router.push({ pathname: '/shopping', params: { add: '1' } }) });
  }

  return (
    <View style={[StyleSheet.absoluteFill, styles.letThrough]}>
      {open ? (
        <Backdrop
          accessibilityLabel="Close"
          accessibilityRole="button"
          tabIndex={-1}
          onPress={close}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(2, 6, 23, 0.45)' }]}
        />
      ) : null}
      <View
        // Lines up with the end of the page's content on a wide screen.
        style={[{ position: 'absolute', bottom: 0, left: 0, right: 0, alignItems: 'center' }, styles.letThrough]}>
        <View ref={menu} style={[{ width: '100%', maxWidth: wide ? COLUMNS_WIDTH : 720, padding: theme.spacing.lg, alignItems: 'flex-end', gap: theme.spacing.md }, styles.letThrough]}>
          {open ? (
            <View
              accessibilityViewIsModal
              accessibilityLabel="What to add"
              role="group"
              style={{
                minWidth: 220,
                backgroundColor: theme.colours.surface,
                borderColor: theme.colours.border,
                borderWidth: 1,
                borderRadius: theme.radii.lg,
                paddingVertical: theme.spacing.sm,
              }}>
              {choices.map((choice, index) => (
                <Pressable
                  key={choice.label}
                  ref={index === 0 ? first : undefined}
                  accessibilityRole="button"
                  accessibilityLabel={`Add: ${choice.label}`}
                  onPress={() => {
                    setOpen(false);
                    choice.open();
                  }}
                  style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 48, paddingHorizontal: theme.spacing.lg }}>
                  <SymbolView name={choice.icon} tintColor={theme.colours.primary} size={22} />
                  <AppText>{choice.label}</AppText>
                </Pressable>
              ))}
            </View>
          ) : null}
          <Pressable
            ref={button}
            accessibilityRole="button"
            accessibilityLabel={open ? 'Close the add menu' : 'Add something'}
            aria-expanded={open}
            onPress={() => (open ? close() : setOpen(true))}
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: theme.colours.primaryFill,
              boxShadow: '0 2px 8px rgba(2, 6, 23, 0.3)',
            }}>
            <SymbolView
              name={open ? { ios: 'xmark', android: 'close', web: 'close' } : { ios: 'plus', android: 'add', web: 'add' }}
              tintColor={theme.colours.primaryText}
              size={28}
            />
          </Pressable>
        </View>
      </View>
    </View>
  );
}

// The web only understands box-none in a style sheet. Written inline it's ignored, and the page under the button can't be tapped.
const styles = StyleSheet.create({ letThrough: { pointerEvents: 'box-none' } });
