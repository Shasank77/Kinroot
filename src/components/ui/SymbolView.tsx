import { SymbolView as ExpoSymbolView, type SymbolViewProps } from 'expo-symbols';

import { SYMBOLS } from '@/lib/symbols';

export type { SymbolViewProps };

/** An icon. Use this one instead of expo-symbols, which downloads every icon there is on the web. */
export function SymbolView(props: SymbolViewProps) {
  return <ExpoSymbolView {...props} {...(SYMBOLS ? { weight: { ios: 'regular' as const, android: SYMBOLS } } : null)} />;
}
