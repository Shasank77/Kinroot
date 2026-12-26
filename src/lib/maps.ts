import { Linking, Platform } from 'react-native';

import { openPage } from './links';

/** Finds a place in the phone's maps app, or in a new tab on the web. */
export async function openInMaps(place: string): Promise<void> {
  const query = encodeURIComponent(place);
  const web = `https://www.google.com/maps/search/?api=1&query=${query}`;
  if (Platform.OS === 'web') {
    await openPage(web);
    return;
  }
  const app = Platform.OS === 'ios' ? `https://maps.apple.com/?q=${query}` : `geo:0,0?q=${query}`;
  await Linking.openURL(app).catch(() => openPage(web));
}
