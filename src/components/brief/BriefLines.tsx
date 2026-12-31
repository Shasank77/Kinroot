import { router } from 'expo-router';
import { Platform, View } from 'react-native';

import { AppText, SymbolView, type SymbolViewProps } from '@/components/ui';
import { Pressable } from '@/components/ui/Press';
import type { Brief, BriefHeading } from '@/domain/brief';
import { formatTime } from '@/domain/time';
import { useTheme } from '@/theme';

const CAKE = { ios: 'birthday.cake', android: 'cake', web: 'cake' } as const;

const ICONS: Record<BriefHeading, SymbolViewProps['name']> = {
  'Your work': { ios: 'briefcase', android: 'work', web: 'work' },
  'Your tasks': { ios: 'checkmark.circle', android: 'task_alt', web: 'task_alt' },
  'Your calendar': { ios: 'iphone', android: 'smartphone', web: 'smartphone' },
  'Your workouts': { ios: 'figure.run', android: 'directions_run', web: 'directions_run' },
  'Your plans': { ios: 'calendar', android: 'calendar_month', web: 'calendar_month' },
  'You are helping with': { ios: 'person.2', android: 'group', web: 'group' },
  Birthdays: CAKE,
  'Birthdays today': CAKE,
  'Birthdays and events this week': CAKE,
  'Income so far': { ios: 'dollarsign.circle', android: 'payments', web: 'payments' },
  Shopping: { ios: 'cart', android: 'shopping_cart', web: 'shopping_cart' },
};

/** Everything in a brief, under its headings. */
export function BriefLines({ brief }: { brief: Brief }) {
  const theme = useTheme();
  return brief.sections.map((section) => (
    <View key={section.heading} style={{ gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
        <SymbolView name={ICONS[section.heading]} tintColor={theme.colours.primary} size={16} />
        <AppText variant="caption" colour={theme.colours.primary}>
          {section.heading}
        </AppText>
      </View>
      {section.lines.map((line) => (
        <AppText key={line}>{line}</AppText>
      ))}
    </View>
  ));
}

interface BriefReminderProps {
  enabled: boolean;
  briefTime: string;
  /** True when the brief is the full Plus one. */
  full: boolean;
}

/** When the phone gets the brief, with a way to change it. The web app can't send reminders. */
export function BriefReminder({ enabled, briefTime, full }: BriefReminderProps) {
  const theme = useTheme();
  if (Platform.OS === 'web') return null;
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push('/settings/brief')} style={{ minHeight: 44, justifyContent: 'center' }}>
      <AppText variant="caption" colour={theme.colours.primary}>
        {enabled
          ? `Your phone gets the day’s brief at ${formatTime(briefTime)}.${full ? '' : ' Plus adds income, birthdays and shopping.'} Change ›`
          : 'Phone reminders are off. Turn them on ›'}
      </AppText>
    </Pressable>
  );
}
