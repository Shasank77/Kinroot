import { AppText, Button, Card, CardTitle, Disclosure } from '@/components/ui';
import { useGetStarted } from '@/data/getStarted';
import { WHATS_NEW } from '@/domain/whatsNew';
import { isText, useSaved } from '@/lib/saved';
import { useTourOn } from '@/lib/tour';
import { WHATS_NEW_KEY } from '@/lib/whatsNew';

/** Today: what changed in the last update, until the person has read it. */
export function WhatsNewCard() {
  const { value, save } = useSaved(WHATS_NEW_KEY, isText);
  const { steps } = useGetStarted();
  const touring = useTourOn();
  // Someone still setting up has enough to read.
  if (value === undefined || value === WHATS_NEW.id || steps.length > 0 || touring) return null;
  const [first, ...rest] = WHATS_NEW.lines;
  return (
    <Card>
      <CardTitle icon="news">What’s new</CardTitle>
      {/* One line, so the day's plans stay near the top of the page. */}
      <AppText>{first}</AppText>
      {rest.length ? (
        <Disclosure label={rest.length === 1 ? '1 more change' : `${rest.length} more changes`}>
          {rest.map((line) => (
            <AppText key={line}>{line}</AppText>
          ))}
        </Disclosure>
      ) : null}
      {/* Short, so the plus button never covers it. */}
      <Button label="Got it" variant="secondary" style={{ alignSelf: 'flex-start' }} onPress={() => save(WHATS_NEW.id)} />
    </Card>
  );
}
