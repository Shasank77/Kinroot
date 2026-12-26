import { View } from 'react-native';

import { useTheme } from '@/theme';

import { AppText } from './AppText';
import { Avatar } from './Avatar';

interface AvatarStackProps {
  members: { id: string; name: string; colour: string; emoji?: string | null }[];
  size?: number;
  max?: number;
}

/** The people involved in something, as overlapping avatars in their colours. */
export function AvatarStack({ members, size = 28, max = 4 }: AvatarStackProps) {
  const theme = useTheme();
  if (members.length === 0) return null;
  const shown = members.length > max ? members.slice(0, max - 1) : members;
  const more = members.length - shown.length;
  return (
    <View accessible accessibilityLabel={members.map((m) => m.name).join(', ')} style={{ flexDirection: 'row', alignItems: 'center' }}>
      {shown.map((member, index) => (
        <View
          key={member.id}
          style={{
            marginLeft: index === 0 ? 0 : -size / 4,
            borderRadius: size,
            borderWidth: 2,
            borderColor: theme.colours.surface,
          }}>
          <Avatar name={member.name} colour={member.colour} emoji={member.emoji} size={size} />
        </View>
      ))}
      {more > 0 ? (
        <AppText variant="caption" muted style={{ marginLeft: theme.spacing.xs }}>
          +{more}
        </AppText>
      ) : null}
    </View>
  );
}
