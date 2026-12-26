import { View } from 'react-native';

import { AppText, Button, Card, CardTitle } from '@/components/ui';
import { useGetStarted } from '@/data/getStarted';
import { WHATS_NEW } from '@/domain/whatsNew';
import { isText, useSaved } from '@/lib/saved';
import { useTourOn } from '@/lib/tour';
import { WHATS_NEW_KEY } from '@/lib/whatsNew';
import { useTheme } from '@/theme';

/** Today: what changed in the last update, until the person has read it. */
export function WhatsNewCard() {
  const theme = useTheme();
  const { value, save } = useSaved(WHATS_NEW_KEY, isText);
  const { steps } = useGetStarted();
  const touring = useTourOn();
  // Someone still setting up has enough to read.
  if (value === undefined || value === WHATS_NEW.id || steps.length > 0 || touring) return null;
  return (
    <Card>
      <CardTitle icon="news">What’s new</CardTitle>
      {WHATS_NEW.lines.map((line) => (
        <View key={line} style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <AppText aria-hidden colour={theme.colours.primary}>
            •
          </AppText>
          <AppText style={{ flex: 1 }}>{line}</AppText>
        </View>
      ))}
      {/* Short, so the plus button never covers it. */}
      <Button label="Got it" variant="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => save(WHATS_NEW.id)} />
    </Card>
  );
}
