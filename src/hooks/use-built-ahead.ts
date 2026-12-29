import { startTransition, useEffect, useState } from 'react';

/** Time for the screen underneath to finish sliding in. */
const BUILD_AFTER_MS = 600;
/** The longest to wait for a quiet moment after that. */
const BUILD_WITHIN_MS = 3000;

/**
 * For a panel that is kept built while closed, so a tap opens it at once: true from the first quiet moment
 * after the screen appears, or as soon as the panel is wanted. Then it stays true.
 */
export function useBuiltAhead(visible: boolean): boolean {
  const [built, setBuilt] = useState(visible);
  if (visible && !built) setBuilt(true);

  useEffect(() => {
    let idle: number | undefined;
    const timer = setTimeout(() => {
      idle = requestIdleCallback(() => startTransition(() => setBuilt(true)), { timeout: BUILD_WITHIN_MS });
    }, BUILD_AFTER_MS);
    return () => {
      clearTimeout(timer);
      if (idle !== undefined) cancelIdleCallback(idle);
    };
  }, []);

  return built;
}
