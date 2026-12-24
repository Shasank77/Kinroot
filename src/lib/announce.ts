import { AccessibilityInfo, Platform } from 'react-native';

/** Has the phone's screen reader say something. On the web, use role="alert" or aria-live instead. */
export function announce(message: string) {
  if (Platform.OS === 'web') return;
  if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
  else AccessibilityInfo.announceForAccessibility(message);
}
