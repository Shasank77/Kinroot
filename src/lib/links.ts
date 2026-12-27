import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

import search from '../../landing/search.json';

/** Kinroot's pages on the Gurk Studio site. Google Play asks for both. */
export const PRIVACY_POLICY_URL = 'https://gurkstudio.com.au/kinroot/privacy/';
export const DELETE_ACCOUNT_URL = 'https://gurkstudio.com.au/kinroot/delete-account/';
/**
 * Set EXPO_PUBLIC_SUPPORT_EMAIL (Expo > Environment variables) to Kinroot's own address
 * once it exists. Until then it's the address in the privacy policy, from landing/search.json.
 */
export const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || search.supportEmail;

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
