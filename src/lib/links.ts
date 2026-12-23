import * as WebBrowser from 'expo-web-browser';

/** Kinroot's pages on the Gurk Studio site. Google Play asks for both. */
export const PRIVACY_POLICY_URL = 'https://gurkstudio.com.au/kinroot/privacy/';
export const DELETE_ACCOUNT_URL = 'https://gurkstudio.com.au/kinroot/delete-account/';
export const SUPPORT_EMAIL = 'hello@gurkstudio.com.au';

/** Opens a page in the in-app browser, or a new tab on the web. */
export function openPage(url: string): Promise<unknown> {
  return WebBrowser.openBrowserAsync(url).catch(() => undefined);
}
