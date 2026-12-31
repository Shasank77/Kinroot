import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { useTheme } from '@/theme';
import { useWide } from '@/theme/useWide';

import { BENEFITS } from './benefitList';

/** How much of each screen shows before the panel cuts it off. */
const SHOWN = { phone: 260, wide: 420 };

/** What Kinroot does, each with its screen from the app. On a computer the first one is the big one. */
export function Benefits() {
  const theme = useTheme();
  const wide = useWide();
  const dark = theme.scheme === 'dark' ? '-dark' : '';
  return (
    <View style={{ flexDirection: wide ? 'row' : 'column', flexWrap: 'wrap', gap: theme.spacing.lg }}>
      {BENEFITS.map(({ title, text, screen, tile }, i) => {
        const colours = theme.colours.tiles[tile];
        const beside = wide && i === 0;
        return (
          <View
            key={screen}
            style={{
              flexBasis: beside ? '100%' : 0,
              flexGrow: wide ? 1 : 0,
              flexShrink: 0,
              ...(wide ? null : { flexBasis: 'auto' }),
              flexDirection: beside ? 'row' : 'column',
              alignItems: beside ? 'center' : 'stretch',
              gap: beside ? theme.spacing.xxl : theme.spacing.xl,
              paddingTop: wide ? 40 : theme.spacing.xl,
              paddingHorizontal: wide ? 40 : theme.spacing.xl,
              borderRadius: 28,
              overflow: 'hidden',
              backgroundColor: colours.fill,
            }}>
            <View style={{ gap: theme.spacing.sm, ...(beside ? { flex: 1, paddingBottom: 40 } : null) }}>
              <AppText
                variant="title"
                accessibilityRole="header"
                aria-level={2}
                colour={colours.text}
                style={beside ? { fontSize: 36, lineHeight: 42 } : wide ? { fontSize: 26, lineHeight: 32 } : { fontSize: 22, lineHeight: 28 }}>
                {title}
              </AppText>
              <AppText colour={colours.muted} style={{ fontSize: 17, lineHeight: 26, maxWidth: 420 }}>
                {text}
              </AppText>
            </View>
            <View style={{ height: wide ? SHOWN.wide : SHOWN.phone, alignItems: 'center', ...(beside ? { flex: 1 } : null) }}>
              {/* The words above say what the picture shows, so it isn't read out. */}
              <img
                src={`/landing/${screen}${dark}.webp`}
                alt=""
                width={640}
                height={1280}
                loading="lazy"
                style={{
                  width: '100%',
                  maxWidth: 320,
                  height: 'auto',
                  borderRadius: 28,
                  boxShadow: '0 0 0 1px rgba(15, 23, 42, 0.12), 0 24px 48px -20px rgba(15, 23, 42, 0.35)',
                }}
              />
            </View>
          </View>
        );
      })}
    </View>
  );
}
