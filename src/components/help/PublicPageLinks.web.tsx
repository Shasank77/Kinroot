import { View } from 'react-native';

import { useTheme } from '@/theme';

const LINKS = [
  { href: '/maple-alternative', label: 'Moving from the Maple app' },
  { href: '/shift-pay-australia', label: 'How shift pay works in Kinroot' },
];

/** Links to the public pages in landing/. They're plain pages outside the app, so they need real links, not the router. */
export function PublicPageLinks() {
  const theme = useTheme();
  return (
    <View role="navigation" aria-label="More about Kinroot">
      {LINKS.map(({ href, label }) => (
        <a
          key={href}
          href={href}
          style={{ ...theme.type.body, lineHeight: `${theme.type.body.lineHeight}px`, color: theme.colours.primary, display: 'flex', alignItems: 'center', minHeight: 44 }}>
          {label}
        </a>
      ))}
    </View>
  );
}
