import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

/** Kinroot's pages on the Gurk Studio site. Google Play asks for both. */
export const PRIVACY_POLICY_URL = 'https://gurkstudio.com.au/kinroot/privacy/';
export const DELETE_ACCOUNT_URL = 'https://gurkstudio.com.au/kinroot/delete-account/';
export const SUPPORT_EMAIL = 'shasank.ghimire1@gmail.com';

/** Opens a page in the in-app browser, or a new tab on the web. */
export function openPage(url: string): Promise<unknown> {
  return WebBrowser.openBrowserAsync(url).catch(() => undefined);
}

/** Opens a mailto link in the person's email app. False when the phone has none; a browser can't tell. */
export async function openEmail(url: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    // Linking would leave an empty tab behind.
    window.location.href = url;
    return true;
  }
  return Linking.openURL(url).then(
    () => true,
    () => false,
  );
}
