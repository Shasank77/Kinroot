import { useColorScheme } from 'react-native';

import { colours, radii, spacing, typeScale, type ColourScheme, type ThemeColours } from './tokens';

export * from './tokens';

export interface Theme {
  scheme: ColourScheme;
  colours: ThemeColours;
  spacing: typeof spacing;
  radii: typeof radii;
  type: typeof typeScale;
}

export function themeFor(scheme: ColourScheme): Theme {
  return { scheme, colours: colours[scheme], spacing, radii, type: typeScale };
}

/** The current theme, following the phone's light or dark setting. */
export function useTheme(): Theme {
  return themeFor(useColorScheme() === 'dark' ? 'dark' : 'light');
}
