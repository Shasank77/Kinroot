import type { ReactNode } from 'react';

export interface PullToRefresh {
  /** For the phone's own control. */
  native?: { refreshing: boolean; onRefresh(): void };
  /** What the web draws at the top of the page. */
  indicator?: ReactNode;
}

/** Long enough to see that something happened, when everything loads at once. */
export const SHOW_AT_LEAST_MS = 500;
