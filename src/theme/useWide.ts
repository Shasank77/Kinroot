import { useWindowDimensions } from 'react-native';

/** Room for the menu down the side and two columns, as on a computer. */
export function useWide(): boolean {
  return useWindowDimensions().width >= 1024;
}
