import { router } from 'expo-router';
import { SymbolView, type SymbolViewProps } from '@/components/ui/SymbolView';
import { useState } from 'react';
import { Platform, Pressable, View } from 'react-native';

import { AppText, Card, CardTitle, Chevron } from '@/components/ui';
import { shortenBrief, type Brief, type BriefHeading } from '@/domain/brief';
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

interface BriefCardProps {
  title: string;
  view: 'day' | 'week';
  brief: Brief | undefined;
  enabled: boolean;
  briefTime: string;
  /** True when the brief is the full Plus one. */
  full: boolean;
  /** Folded to its first line, once read. */
  read: boolean;
  onRead(read: boolean): void;
}

/** The brief for the day or week picked at the top of the Today tab. */
export function BriefCard({ title, view, brief, enabled, briefTime, full, read, onRead }: BriefCardProps) {
  const theme = useTheme();
  const on = theme.colours.primaryText;
  const [open, setOpen] = useState(false);
  const short = brief ? shortenBrief(brief, view) : null;
  const whole = open || !short?.hidden;
  return (
    <Card style={{ backgroundColor: theme.colours.primaryFill, borderColor: theme.colours.primaryFill }}>
      <Pressable
        accessibilityRole="button"
        aria-expanded={!read}
        accessibilityLabel={`${title.charAt(0)}${title.slice(1).toLowerCase()}, ${read ? 'show' : 'fold away'}`}
        disabled={!brief}
        onPress={() => onRead(!read)}
        // The row is 44 high to tap, without pushing the first line down.
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs, minHeight: 44, marginVertical: -theme.spacing.md }}>
        <AppText variant="caption" colour={on} style={{ flex: 1 }}>
          {title}
        </AppText>
        {brief ? (
          <>
            <AppText variant="caption" colour={on}>
              {read ? 'Show' : 'Fold away'}
            </AppText>
            <Chevron open={!read} colour={on} />
          </>
        ) : null}
      </Pressable>
      {!brief ? (
        <AppText colour={on}>Getting your brief ready…</AppText>
      ) : (
        <>
          <CardTitle colour={on}>
            {brief.headline}
          </CardTitle>
          {read || whole
            ? null
            : // Three lines at most, each with its icon in place of a heading, so the plans show without scrolling.
              short.sections.flatMap((section) =>
                section.lines.map((line) => (
                  <View key={`${section.heading}:${line}`} accessible accessibilityLabel={`${section.heading}: ${line}`} style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
                    <View style={{ paddingTop: 3 }}>
                      <SymbolView name={ICONS[section.heading]} tintColor={on} size={16} />
                    </View>
                    <AppText colour={on} style={{ flex: 1 }}>
                      {line}
                    </AppText>
                  </View>
                )),
              )}
          {(read || !whole ? [] : brief.sections).map((section) => (
            <View key={section.heading} style={{ gap: 2 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
                <SymbolView name={ICONS[section.heading]} tintColor={on} size={16} />
                <AppText variant="caption" colour={on}>
                  {section.heading}
                </AppText>
              </View>
              {section.lines.map((line) => (
                <AppText key={line} colour={on}>
                  {line}
                </AppText>
              ))}
            </View>
          ))}
          {short?.hidden && !read ? (
            <Pressable
              accessibilityRole="button"
              aria-expanded={open}
              onPress={() => setOpen(!open)}
              style={{ minHeight: 44, justifyContent: 'center' }}>
              <AppText variant="subtitle" colour={on}>
                {open ? 'Show less' : `Show all (${short.hidden} more)`}
              </AppText>
            </Pressable>
          ) : null}
        </>
      )}
      {/* The web app can't send reminders. */}
      {Platform.OS !== 'web' && !read && whole ? (
        <Pressable accessibilityRole="link" onPress={() => router.push('/settings/brief')} style={{ minHeight: 44, justifyContent: 'center' }}>
          <AppText variant="caption" colour={on}>
            {enabled
              ? `Your phone gets the day’s brief at ${formatTime(briefTime)}.${full ? '' : ' Plus adds income, birthdays and shopping.'} Change ›`
              : 'Phone reminders are off. Turn them on ›'}
          </AppText>
        </Pressable>
      ) : null}
    </Card>
  );
}
