import { useEffect } from 'react';

import { lowerCurtain } from '@/lib/curtain';

/** For the screens an area opens on: lifts the curtain once this screen has been drawn. */
export function useLowerCurtain() {
  useEffect(() => {
    // The first frame hands the screen to the phone, the second comes after it has been drawn.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(lowerCurtain);
    });
    return () => cancelAnimationFrame(frame);
  }, []);
}
