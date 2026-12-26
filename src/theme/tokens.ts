/**
 * Kinroot design tokens, taken from the Kinroot screen designs:
 * teal brand colour, Space Grotesk headings and Inter body text.
 */

export const palette = {
  teal900: '#134E4A',
  teal700: '#0F766E',
  teal600: '#0D9488',
  teal300: '#5EEAD4',
  teal100: '#CCFBF1',
  teal50: '#F0FDFA',
  amber500: '#F59E0B',
  amber100: '#FEF3C7',
  coral500: '#F97362',
  violet500: '#8B5CF6',
  sky500: '#0EA5E9',
  pink700: '#BE185D',
  blue700: '#1D4ED8',
  brown800: '#92400E',
  lime500: '#84CC16',
  fuchsia500: '#D946EF',
  green700: '#15803D',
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

/** Colours people can pick for a household member or a job. The brand's teal is left out, because it marks buttons and links. */
export const memberColours = [
  palette.violet500,
  palette.amber500,
  palette.coral500,
  palette.sky500,
  palette.green600,
  palette.pink700,
  palette.blue700,
  palette.brown800,
  palette.lime500,
  palette.fuchsia500,
] as const;

export type ColourScheme = 'light' | 'dark';

export interface ThemeColours {
  background: string;
  surface: string;
  surfaceMuted: string;
  /** Edges of cards and lines between rows. */
  border: string;
  /** Edges of things people type in, tick or choose. Stands out at least 3 to 1. */
  outline: string;
  text: string;
  textMuted: string;
  /** Examples in empty fields. Fainter than textMuted, so they don't look typed in. */
  placeholder: string;
  /** Brand colour for text, icons and outlines. */
  primary: string;
  /** Brand colour behind primaryText, such as buttons. */
  primaryFill: string;
  primaryText: string;
  primarySoft: string;
  accent: string;
  accentSoft: string;
  /** Red for text and outlines. */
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
    outline: '#7C8BA1',
    text: palette.slate900,
    textMuted: palette.slate500,
    placeholder: palette.slate500,
    primary: palette.teal700,
    primaryFill: palette.teal700,
    primaryText: palette.white,
    primarySoft: palette.teal50,
    accent: palette.amber500,
    accentSoft: palette.amber100,
    danger: palette.red600,
    success: palette.green700,
    tabInactive: palette.slate500,
  },
  dark: {
    background: palette.slate950,
    surface: palette.slate900,
    surfaceMuted: palette.slate800,
    border: palette.slate700,
    outline: palette.slate500,
    text: palette.slate50,
    textMuted: '#B4C0D0',
    placeholder: palette.slate400,
    primary: palette.teal300,
    primaryFill: palette.teal700,
    primaryText: palette.white,
    primarySoft: palette.teal900,
    accent: palette.amber500,
    accentSoft: '#3B2F12',
    danger: '#F87171',
    success: '#4ADE80',
    tabInactive: palette.slate400,
  },
};

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** How far apart two #RRGGBB colours are, from 1 to 21. Small text needs 4.5. */
export function contrast(a: string, b: string): number {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

const INK = '#020617';

/** White, or near-black where white would be hard to read, for text on a colour someone picked. */
export function textOn(background: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(background)) return palette.white;
  return contrast(palette.white, background) >= 4.5 ? palette.white : INK;
}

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
  caption: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
} as const;

export type TypeVariant = keyof typeof typeScale;
