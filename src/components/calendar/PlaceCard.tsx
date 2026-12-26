import { Card, LinkRow } from '@/components/ui';
import { openInMaps } from '@/lib/maps';

/** Where a plan is. A tap finds it in maps. */
export function PlaceCard({ place }: { place: string | null | undefined }) {
  if (!place) return null;
  return (
    <Card style={{ paddingVertical: 4 }}>
      <LinkRow icon={{ ios: 'mappin.and.ellipse', android: 'location_on', web: 'location_on' }} title={place} detail="Open in maps" onPress={() => openInMaps(place)} />
    </Card>
  );
}
