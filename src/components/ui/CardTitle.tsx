import { AppText, type AppTextProps } from './AppText';

/** React Native's types leave this web attribute out. */
const SECTION_LEVEL: object = { 'aria-level': 2 };

/** The title of a card or section. Screen reader users can jump from one to the next. */
export function CardTitle({ variant = 'subtitle', ...rest }: AppTextProps) {
  return <AppText {...rest} {...SECTION_LEVEL} variant={variant} accessibilityRole="header" />;
}
