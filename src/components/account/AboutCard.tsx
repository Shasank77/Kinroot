import { AppText, Button, Card } from '@/components/ui';
import { DELETE_ACCOUNT_URL, openPage, PRIVACY_POLICY_URL, SUPPORT_EMAIL } from '@/lib/links';
import { useTheme } from '@/theme';

/** Me tab: the privacy policy, how deleting works, and who to contact. */
export function AboutCard() {
  const theme = useTheme();
  return (
    <Card style={{ gap: theme.spacing.sm }}>
      <AppText variant="subtitle">Privacy and contact</AppText>
      <Button label="Privacy policy" variant="secondary" accessibilityRole="link" onPress={() => openPage(PRIVACY_POLICY_URL)} />
      <Button
        label="How deleting an account works"
        variant="secondary"
        accessibilityRole="link"
        onPress={() => openPage(DELETE_ACCOUNT_URL)}
      />
      <AppText variant="caption" muted selectable>
        Questions or requests: {SUPPORT_EMAIL}
      </AppText>
    </Card>
  );
}
