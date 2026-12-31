/**
 * Kinroot design tokens, taken from the Kinroot screen designs:
 * teal brand colour, Space Grotesk headings and Inter body text.
 */
import type { TextStyle } from 'react-native';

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

/** A coloured tile and the text on it. */
export interface Tile {
  fill: string;
  text: string;
  /** Smaller text on the tile. */
  muted: string;
  /** Bars and marks on the tile. */
  mark: string;
}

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
  /** Text on someone's colour made soft (see softFill), where the usual ones are too faint. */
  softMuted: string;
  softPrimary: string;
  softSuccess: string;
  tiles: Record<'mint' | 'blue' | 'violet' | 'amber', Tile>;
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
    softMuted: '#475569',
    softPrimary: '#115E59',
    softSuccess: '#166534',
    tiles: {
      mint: { fill: '#CFF5EA', text: '#134E4A', muted: '#2B645F', mark: palette.teal700 },
      blue: { fill: '#DBEAFE', text: '#1E3A8A', muted: '#3B558F', mark: '#2563EB' },
      violet: { fill: '#EDE7FE', text: '#3B1D82', muted: '#5C4A93', mark: '#7C3AED' },
      amber: { fill: '#FEF0CF', text: '#713F12', muted: '#7D5520', mark: '#B45309' },
    },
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
    softMuted: '#CBD5E1',
    softPrimary: palette.teal300,
    softSuccess: '#86EFAC',
    tiles: {
      mint: { fill: '#123B38', text: '#D9FBF1', muted: '#A9D9CF', mark: palette.teal300 },
      blue: { fill: '#172E55', text: '#DBEAFE', muted: '#ABC5EE', mark: '#60A5FA' },
      violet: { fill: '#2C2354', text: '#EDE9FE', muted: '#C6BBF0', mark: '#A78BFA' },
      amber: { fill: '#3B2F12', text: '#FEF3C7', muted: '#E0C78A', mark: palette.amber500 },
    },
  },
};

const HEX = /^#[0-9a-f]{6}$/i;

/** How much of someone's colour goes into the card behind their plan. */
const SOFT = { light: 0.12, dark: 0.22 } as const;

/** Someone's colour, faint enough to read text on. Anything that isn't a colour gives a plain card. */
export function softFill(colour: string, scheme: ColourScheme): string {
  const { surface } = colours[scheme];
  if (!HEX.test(colour)) return surface;
  return mix(surface, colour, SOFT[scheme]);
}

/** Someone's colour for the edge of their soft card: strong enough to tell two people apart. */
export function softEdge(colour: string, scheme: ColourScheme): string {
  const { surface, border } = colours[scheme];
  return HEX.test(colour) ? mix(surface, colour, 0.6) : border;
}

/** Two #RRGGBB colours mixed, with `part` of the second. */
function mix(first: string, second: string, part: number): string {
  const channel = (i: number) => {
    const [from, to] = [first, second].map((hex) => parseInt(hex.slice(i, i + 2), 16));
    return Math.round(from + (to - from) * part)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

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
  if (!HEX.test(background)) return palette.white;
  return contrast(palette.white, background) >= 4.5 ? palette.white : INK;
}

/** Someone's colour for an icon on `fill`, made darker or lighter only as far as it needs to stand out. */
export function markOn(colour: string, fill: string): string {
  if (!HEX.test(colour)) return textOn(fill);
  const towards = textOn(fill);
  for (let part = 0; part < 1; part += 0.1) {
    const mixed = mix(colour, towards, part);
    if (contrast(mixed, fill) >= 3) return mixed;
  }
  return towards;
}

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;

export const radii = { sm: 8, md: 12, lg: 20, pill: 999 } as const;

export const fonts = {
  heading: 'SpaceGrotesk_600SemiBold',
  headingBold: 'SpaceGrotesk_700Bold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
} as const;

export const typeScale = {
  display: { fontFamily: fonts.headingBold, fontSize: 28, lineHeight: 34 },
  greeting: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 30 },
  title: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
  subtitle: { fontFamily: fonts.bodySemiBold, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.bodyMedium, fontSize: 13, lineHeight: 18 },
} as const;

/** Digits of one width, so hours and amounts under each other line up. */
export const figures: TextStyle = { fontVariant: ['tabular-nums'] };

export type TypeVariant = keyof typeof typeScale;
