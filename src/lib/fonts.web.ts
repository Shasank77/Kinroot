import { FontDisplay, type FontSource } from 'expo-font';

import { SYMBOLS } from './symbols.web';

// Text shows in the device's own font until these arrive.
const swap = (uri: number): FontSource => ({ uri, display: FontDisplay.SWAP });

/** Cut down to the letters and icons Kinroot uses, by scripts/web-fonts.py. A tenth of the full files' size. */
export const FONTS: Record<string, FontSource> = {
  Inter_400Regular: swap(require('../../assets/fonts/web/Inter_400Regular.woff2')),
  Inter_500Medium: swap(require('../../assets/fonts/web/Inter_500Medium.woff2')),
  Inter_600SemiBold: swap(require('../../assets/fonts/web/Inter_600SemiBold.woff2')),
  SpaceGrotesk_600SemiBold: swap(require('../../assets/fonts/web/SpaceGrotesk_600SemiBold.woff2')),
  SpaceGrotesk_700Bold: swap(require('../../assets/fonts/web/SpaceGrotesk_700Bold.woff2')),
  // An icon's code means nothing in another font, so it stays blank instead of swapping.
  [SYMBOLS.name]: { uri: SYMBOLS.font },
};
