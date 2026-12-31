import { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';

import { useAppearance } from '@/lib/appearance';

import { colours, figures, radii, spacing, typeScale, type ColourScheme, type ThemeColours } from './tokens';

export * from './tokens';

export interface Theme {
  scheme: ColourScheme;
  colours: ThemeColours;
  spacing: typeof spacing;
  radii: typeof radii;
  type: typeof typeScale;
  figures: typeof figures;
}

export function themeFor(scheme: ColourScheme): Theme {
  return { scheme, colours: colours[scheme], spacing, radii, type: typeScale, figures };
}

const neverChanges = () => () => undefined;

/**
 * The current theme: what the person chose, or else the device's light or dark setting. Web pages
 * are pre-rendered in light, so the first web render is light too; starting
 * in dark would leave the pre-rendered light colours behind dark-theme text.
 */
export function useTheme(): Theme {
  const device = useColorScheme();
  const choice = useAppearance();
  const scheme = choice === 'system' ? device : choice;
  const started = useSyncExternalStore(neverChanges, () => true, () => false);
  return themeFor(started && scheme === 'dark' ? 'dark' : 'light');
}
