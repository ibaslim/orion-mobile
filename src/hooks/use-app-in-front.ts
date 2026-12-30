import { useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

const subscribe = (listener: () => void) => {
  const subscription = AppState.addEventListener('change', listener);
  return () => subscription.remove();
};

/** Whether the app is in front, to stop asking servers for things in the background. */
export const useAppInFront = () =>
  useSyncExternalStore(
    subscribe,
    () => AppState.currentState !== 'background',
    () => true,
  );
