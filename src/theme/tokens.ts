/**
 * Kinroot design tokens, taken from the Kinroot screen designs:
 * teal brand colour, Space Grotesk headings and Inter body text.
 */

export const palette = {
  teal900: '#134E4A',
  teal700: '#0F766E',
  teal600: '#0D9488',
  teal100: '#CCFBF1',
  teal50: '#F0FDFA',
  amber500: '#F59E0B',
  amber100: '#FEF3C7',
  coral500: '#F97362',
  violet500: '#8B5CF6',
  sky500: '#0EA5E9',
  green600: '#16A34A',
  red600: '#DC2626',
  slate950: '#0B1220',
  slate900: '#0F172A',
  slate800: '#1E293B',
  slate700: '#334155',
  slate500: '#64748B',
  slate400: '#94A3B8',
  slate200: '#E2E8F0',
  slate100: '#F1F5F9',
  slate50: '#F8FAFC',
  white: '#FFFFFF',
} as const;

/** Colours people can pick for a household member or a job. */
export const memberColours = [
  palette.teal700,
  palette.amber500,
  palette.coral500,
  palette.violet500,
  palette.sky500,
  palette.green600,
] as const;

export type ColourScheme = 'light' | 'dark';

export interface ThemeColours {
  background: string;
  surface: string;
  surfaceMuted: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  primaryText: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  danger: string;
  success: string;
  tabInactive: string;
}

export const colours: Record<ColourScheme, ThemeColours> = {
  light: {
    background: palette.slate50,
    surface: palette.white,
    surfaceMuted: palette.slate100,
    border: palette.slate200,
    text: palette.slate900,
    textMuted: palette.slate500,
    primary: palette.teal700,
    primaryText: palette.white,
    primarySoft: palette.teal50,
    accent: palette.amber500,
    accentSoft: palette.amber100,
    danger: palette.red600,
    success: palette.green600,
    tabInactive: palette.slate500,
  },
  dark: {
    background: palette.slate950,
    surface: palette.slate900,
    surfaceMuted: palette.slate800,
    border: palette.slate700,
    text: palette.slate50,
    textMuted: palette.slate400,
    primary: palette.teal600,
    primaryText: palette.white,
    primarySoft: palette.teal900,
    accent: palette.amber500,
    accentSoft: '#3B2F12',
    danger: '#F87171',
    success: '#4ADE80',
    tabInactive: palette.slate400,
  },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radii = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const fonts = {
  heading: 'SpaceGrotesk_600SemiBold',
  headingBold: 'SpaceGrotesk_700Bold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

export const typeScale = {
  display: { fontFamily: fonts.headingBold, fontSize: 28, lineHeight: 34 },
  title: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
  subtitle: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16 },
} as const;

export type TypeVariant = keyof typeof typeScale;
