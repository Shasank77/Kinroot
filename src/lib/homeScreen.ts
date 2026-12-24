import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

function inIphoneBrowser(): boolean {
  if (Platform.OS !== 'web' || !/iPhone|iPod/.test(navigator.userAgent)) return false;
  return !(navigator as Navigator & { standalone?: boolean }).standalone;
}

const never = () => () => undefined;

/** True in an iPhone's browser, and false once Kinroot is opened from the Home Screen. */
export function useInIphoneBrowser(): boolean {
  return useSyncExternalStore(never, inIphoneBrowser, () => false);
}
