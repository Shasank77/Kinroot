import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText, type AppTextProps } from './AppText';
import { ICONS, type IconFor } from './icons';
import { SymbolView } from './SymbolView';

/** React Native's types leave this web attribute out. */
const SECTION_LEVEL: object = { 'aria-level': 2 };

interface CardTitleProps extends AppTextProps {
  /** Helps find the section at a glance. The words stay beside it. */
  icon?: IconFor;
}

/** The title of a card or section. Screen reader users can jump from one to the next. */
export function CardTitle({ variant = 'subtitle', icon, style, ...rest }: CardTitleProps) {
  const theme = useTheme();
  const title = <AppText {...rest} {...SECTION_LEVEL} variant={variant} accessibilityRole="header" style={icon ? [{ flexShrink: 1 }, style] : style} />;
  if (!icon) return title;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flexShrink: 1, gap: theme.spacing.sm }}>
      <SymbolView name={ICONS[icon]} tintColor={theme.colours.primary} size={variant === 'title' ? 26 : 22} />
      {title}
    </View>
  );
}
