import { useSyncExternalStore } from 'react';

import { getSessionState, subscribeSession } from '@/services/api';
import type { SessionState } from '@/types/auth';

const getStatus = () => getSessionState().status;

/** Only whether someone is signed in: re-renders when that changes, not on every refresh of the session. */
export function useSessionStatus(): SessionState['status'] {
  return useSyncExternalStore(subscribeSession, getStatus, getStatus);
}

/** The current `SessionState`; re-renders on sign-in, sign-out and refresh. */
export function useSession(): SessionState {
  return useSyncExternalStore(subscribeSession, getSessionState, getSessionState);
}
