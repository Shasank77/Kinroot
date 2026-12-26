import type { SymbolViewProps } from 'expo-symbols';

/** The icon font on Android and the web. */
type SymbolFont = Extract<SymbolViewProps['weight'], object>['android'];

/** Phones use the icon font that comes with expo-symbols. */
export const SYMBOLS: SymbolFont | undefined = undefined;
