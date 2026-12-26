import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

/** How many days and weeks to remember. */
const KEEP = 14;

function parse(raw: string | null): string[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

/** Whether this person folded one brief away, such as "day:2026-12-26". Saved on the device. */
export function useBriefRead(memberId: string | undefined, brief: string): { read: boolean | undefined; setRead(read: boolean): void } {
  const client = useQueryClient();
  const storageKey = `kinroot-brief-read-${memberId}`;
  // The 'phone' key keeps it out of the offline cache.
  const queryKey = ['phone', 'brief-read', memberId];
  const { data } = useQuery({
    queryKey,
    queryFn: async () => parse(await AsyncStorage.getItem(storageKey).catch(() => null)),
    enabled: !!memberId,
    networkMode: 'always',
    staleTime: Infinity,
  });
  const save = useMutation({
    mutationFn: async (next: string[]) => {
      client.setQueryData(queryKey, next);
      await AsyncStorage.setItem(storageKey, JSON.stringify(next));
    },
    networkMode: 'always',
  });
  return {
    read: data?.includes(brief),
    setRead: (read) => {
      const others = (data ?? []).filter((b) => b !== brief);
      save.mutate(read ? [brief, ...others].slice(0, KEEP) : others);
    },
  };
}
