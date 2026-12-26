import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

function parse(raw: string | null): unknown {
  try {
    return JSON.parse(raw ?? 'null');
  } catch {
    return null;
  }
}

/**
 * A small choice kept on this device, such as whose plans to show.
 * `value` is undefined until it's loaded, and null when nothing was chosen.
 */
export function useSaved<T>(key: string | null, isValid: (value: unknown) => value is T): { value: T | null | undefined; save(value: T | null): void } {
  const client = useQueryClient();
  // The 'phone' key keeps it out of the offline cache.
  const queryKey = ['phone', 'saved', key];
  const { data } = useQuery({
    queryKey,
    queryFn: async () => {
      const value = parse(await AsyncStorage.getItem(key!).catch(() => null));
      return isValid(value) ? value : null;
    },
    enabled: !!key,
    networkMode: 'always',
    staleTime: Infinity,
  });
  const store = useMutation({
    mutationFn: async (next: T | null) => {
      client.setQueryData(queryKey, next);
      await saveValue(key!, next);
    },
    networkMode: 'always',
  });
  return {
    value: data,
    save: (value) => {
      if (key) store.mutate(value);
    },
  };
}

export async function saveValue(key: string, value: unknown): Promise<void> {
  if (value === null) await AsyncStorage.removeItem(key);
  else await AsyncStorage.setItem(key, JSON.stringify(value));
}

export const isText = (value: unknown): value is string => typeof value === 'string';
