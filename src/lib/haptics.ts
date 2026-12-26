import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** A light tap you can feel when something is ticked, on phones. Follows the phone's own vibration setting. */
export function tickFeel() {
  if (Platform.OS === 'web') return;
  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
}
