import { AppText, Card, ChoiceChips, Screen } from '@/components/ui';
import { APPEARANCE_LABELS, setAppearance, useAppearance, type AppearanceChoice } from '@/lib/appearance';

/** Me > Light or dark. */
export default function AppearanceScreen() {
  const choice = useAppearance();
  return (
    <Screen>
      <Card>
        <ChoiceChips<AppearanceChoice>
          label="Light or dark"
          value={choice}
          onChange={setAppearance}
          options={(Object.keys(APPEARANCE_LABELS) as AppearanceChoice[]).map((value) => ({ value, label: APPEARANCE_LABELS[value] }))}
        />
        <AppText variant="caption" muted>
          This is saved on this device only.
        </AppText>
      </Card>
    </Screen>
  );
}
