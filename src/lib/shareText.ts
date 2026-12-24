import { Platform, Share } from 'react-native';

import { showNotice } from './notice';

/** True in the browsers that can't open a share sheet, such as Firefox on a computer. */
export const COPIES_INSTEAD = Platform.OS === 'web' && typeof navigator !== 'undefined' && !navigator.share;

/** Opens the share sheet, or copies the text where there is none. */
export async function shareText(message: string): Promise<void> {
  if (!COPIES_INSTEAD) {
    // Closing the sheet without sharing counts as a failure in some browsers.
    await Share.share({ message }).catch(() => undefined);
    return;
  }
  await navigator.clipboard.writeText(message).then(
    () => showNotice('Copied. Paste it into a message.'),
    () => showNotice('Couldn’t copy it. Select the text and copy it yourself.'),
  );
}
