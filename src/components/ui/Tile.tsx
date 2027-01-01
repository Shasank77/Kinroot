import { Children, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';

import { useTheme, type ThemeColours } from '@/theme';

import { AppText } from './AppText';
import { Pressable } from './Press';
import { ICONS, type IconFor } from './icons';
import { Moving } from './Moving';
import { ProgressRing } from './ProgressRing';
import { SymbolView } from './SymbolView';

/** From this text size on, two tiles no longer fit beside each other. */
const LARGE_TEXT = 1.3;

/** Tiles two by two, with an odd one across the row. One under the other when text is large. */
export function Tiles({ children }: { children: ReactNode }) {
  const theme = useTheme();
  const large = useWindowDimensions().fontScale >= LARGE_TEXT;
  const tiles = Children.toArray(children);
  return (
    <View style={{ flexDirection: large ? 'column' : 'row', flexWrap: large ? 'nowrap' : 'wrap', gap: theme.spacing.md }}>
      {tiles.map((tile, index) => (
        <View key={index} style={large ? undefined : { flexGrow: 1, flexBasis: '40%', minWidth: 0 }}>
          {tile}
        </View>
      ))}
    </View>
  );
}

interface TileProps {
  colour: keyof ThemeColours['tiles'];
  icon: IconFor;
  figure: string;
  label: string;
  detail?: string;
  /** How much is done, from 0 to 1, as a bar. */
  part?: number;
  /** How many are done, as a ring in the corner. Say it in `detail` too. */
  ring?: { done: number; total: number };
  /** It's happening right now, so the icon moves gently. Say it in words too. */
  moving?: boolean;
  onPress?: () => void;
}

/** One big number with what it is, on a soft colour. */
export function Tile({ colour, icon, figure, label, detail, part, ring, moving, onPress }: TileProps) {
  const theme = useTheme();
  const tile = theme.colours.tiles[colour];
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={[label, figure, detail].filter(Boolean).join(', ')}
      disabled={!onPress}
      onPress={onPress}
      style={{ flex: 1, minHeight: 80, padding: theme.spacing.md, borderRadius: theme.radii.lg, backgroundColor: tile.fill }}>
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
        <View style={{ flex: 1, minWidth: 0 }}>
          {/* A figure too long to fit beside the icon goes under it. */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: theme.spacing.sm }}>
            <Moving motion={moving ? 'sway' : null}>
              <SymbolView name={ICONS[icon]} tintColor={tile.mark} size={26} />
            </Moving>
            <AppText variant="greeting" colour={tile.text}>
              {figure}
            </AppText>
          </View>
          <AppText variant="caption" colour={tile.text}>
            {label}
          </AppText>
        </View>
        {ring && ring.total > 0 ? (
          <ProgressRing label={label} done={ring.done} total={ring.total} size={48} colour={tile.mark} track={theme.colours.surface} textColour={tile.text} />
        ) : null}
      </View>
      {detail ? (
        <AppText variant="caption" colour={tile.muted} numberOfLines={2}>
          {detail}
        </AppText>
      ) : null}
      {part === undefined ? null : (
        <View style={{ flex: 1, justifyContent: 'flex-end', paddingTop: theme.spacing.sm }}>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: theme.colours.surface, overflow: 'hidden' }}>
            <View style={{ width: `${Math.round(part * 100)}%`, height: 6, borderRadius: 3, backgroundColor: tile.mark }} />
          </View>
        </View>
      )}
    </Pressable>
  );
}

/** What a tile says until its figure is known. */
export function waitingTile({ error, fetchStatus }: { error: unknown; fetchStatus: string }): { figure: string; detail: string } {
  return { figure: '–', detail: error ? 'Couldn’t be loaded' : fetchStatus === 'paused' ? 'Shows when you’re online' : 'Loading…' };
}
