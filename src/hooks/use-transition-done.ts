import { useNavigation } from 'expo-router';
import { useEffect, useState } from 'react';

/** Longer than any screen transition: for a screen that opened without one. */
const FALLBACK_MS = 500;

/**
 * False until the screen has finished sliding in. Hold heavy content back until then: drawing it
 * during the slide makes the slide stutter.
 */
export function useTransitionDone() {
  const navigation = useNavigation();
  const [done, setDone] = useState(false);

  useEffect(() => {
    const finish = () => setDone(true);
    // The stack's own event, which the general navigation type doesn't list.
    const stop = navigation.addListener('transitionEnd' as never, finish as never);
    const timer = setTimeout(finish, FALLBACK_MS);
    return () => {
      stop();
      clearTimeout(timer);
    };
  }, [navigation]);

  return done;
}
