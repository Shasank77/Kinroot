import { useEffect, useState } from 'react';

import { useReducedMotion } from './useReducedMotion';

const NONE: ReadonlySet<string> = new Set();

/** Long enough to see the tick and the line through the name. */
const STAYS_MS = 700;

/**
 * What was ticked a moment ago, so a list can leave it where it is until its tick has been drawn, and only then move
 * it down to the finished ones. Always empty for people who ask for less movement.
 */
export function useJustTicked(done: string[] | undefined): ReadonlySet<string> {
  const reduced = useReducedMotion();
  const [seen, setSeen] = useState(done);
  const [just, setJust] = useState(NONE);
  // Worked out while drawing, not after, so the row never jumps away and back.
  if (done && done.join() !== seen?.join()) {
    setSeen(done);
    const fresh = seen && !reduced ? done.filter((id) => just.has(id) || !seen.includes(id)) : [];
    setJust(fresh.length ? new Set(fresh) : NONE);
  }
  useEffect(() => {
    if (!just.size) return;
    const timer = setTimeout(() => setJust(NONE), STAYS_MS);
    return () => clearTimeout(timer);
  }, [just]);
  return just;
}
