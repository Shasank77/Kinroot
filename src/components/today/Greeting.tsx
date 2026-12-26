import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { hello, type GreetingPart } from '@/domain/brief';
import { useNow } from '@/lib/useNow';
import { useTheme } from '@/theme';

interface GreetingProps {
  name: string | undefined;
  /** What the day holds. Undefined while it loads. */
  parts: GreetingPart[] | undefined;
}

/** The top of Today: hello, and the rest of the day in a sentence. */
export function Greeting({ name, parts }: GreetingProps) {
  const theme = useTheme();
  const now = useNow();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <AppText variant="display" accessibilityRole="header">
        {name ? `${hello(now)}, ${name}` : hello(now)}
      </AppText>
      {parts?.length ? (
        <AppText variant="greeting" muted>
          {parts.map((part, index) => (
            <AppText key={index} variant="greeting" muted={!part.strong}>
              {/* Keeps "2 tasks" and "4 pm" on one line. */}
              {part.text.replace(/(\d) /g, '$1\u00a0')}
            </AppText>
          ))}
        </AppText>
      ) : null}
    </View>
  );
}
