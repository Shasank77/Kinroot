import { View } from 'react-native';

import { AppText, AvatarStack, Card } from '@/components/ui';
import { memberColours, palette, useTheme } from '@/theme';

const SAM = { id: 'sam', name: 'Sam', colour: memberColours[0] };
const PRIYA = { id: 'priya', name: 'Priya', colour: memberColours[3] };
const MIA = { id: 'mia', name: 'Mia', colour: memberColours[1] };

const PLANS = [
  { time: '7:00 am', title: 'Sam at work', people: [SAM] },
  { time: '3:30 pm', title: 'Swimming, Priya helps', people: [MIA, PRIYA] },
  { time: '5:00 pm', title: 'Tidy the lounge', people: [SAM, PRIYA] },
];

/** A small picture of the Today page with made-up plans, for people who haven't signed in. */
export function WelcomePreview() {
  const theme = useTheme();
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="An example of the Today page, with a morning brief and the family’s plans">
      <Card style={{ padding: theme.spacing.md }}>
        <View style={{ backgroundColor: theme.colours.primaryFill, borderRadius: theme.radii.md, padding: theme.spacing.md, gap: 2 }}>
          <AppText variant="caption" colour={palette.teal100}>
            MORNING BRIEF
          </AppText>
          <AppText variant="subtitle" colour={theme.colours.primaryText}>
            1 shift, 1 task and swimming at 3:30
          </AppText>
        </View>
        {PLANS.map((plan) => (
          <View key={plan.title} style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md, minHeight: 32 }}>
            <AppText variant="caption" muted style={{ width: 52 }}>
              {plan.time}
            </AppText>
            <AppText style={{ flex: 1 }}>{plan.title}</AppText>
            <AvatarStack members={plan.people} size={24} />
          </View>
        ))}
      </Card>
    </View>
  );
}
