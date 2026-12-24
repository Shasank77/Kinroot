import { Alert, Platform } from 'react-native';

/** Asks a yes-or-no question. On the web, Alert has no buttons, so use the browser's dialog. */
export function confirm(title: string, message: string, confirmLabel: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel, style: 'destructive', onPress: () => resolve(true) },
    ]);
  });
}

/** Shows a message that stays until the person closes it. */
export function tell(title: string, message: string): void {
  if (Platform.OS !== 'web') Alert.alert(title, message);
  else if (typeof window !== 'undefined') window.alert(`${title}\n\n${message}`);
}
