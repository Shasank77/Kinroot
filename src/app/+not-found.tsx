import { Link, Stack } from 'expo-router';
import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { useTheme } from '@/theme';

export default function NotFoundScreen() {
  const theme = useTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: theme.spacing.md,
          padding: theme.spacing.xl,
          backgroundColor: theme.colours.background,
        }}>
        <AppText variant="title">This page doesn’t exist.</AppText>
        <Link href="/">
          <AppText colour={theme.colours.primary}>Go to Today</AppText>
        </Link>
      </View>
    </>
  );
}
