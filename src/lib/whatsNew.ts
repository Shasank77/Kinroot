import { WHATS_NEW } from '@/domain/whatsNew';

import { saveValue } from './saved';

export const WHATS_NEW_KEY = 'kinroot-whats-new';

/** For someone new, for whom everything is new. */
export function skipWhatsNew(): Promise<void> {
  return saveValue(WHATS_NEW_KEY, WHATS_NEW.id).catch(() => undefined);
}
