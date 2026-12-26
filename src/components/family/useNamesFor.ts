import { useMyHousehold, usePeople } from '@/data/hooks';

/** Names to say in a sentence, "You" first. */
export function useNamesFor(memberIds: string[]): string[] {
  const me = useMyHousehold().data?.me.id;
  const people = usePeople() ?? [];
  const others = memberIds.filter((id) => id !== me).map((id) => people.find((p) => p.id === id)?.name ?? 'someone');
  return memberIds.some((id) => id === me) ? ['You', ...others] : others;
}
