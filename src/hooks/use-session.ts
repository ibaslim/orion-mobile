import { useSyncExternalStore } from 'react';

import { getSessionState, subscribeSession } from '@/services/api';
import type { SessionState } from '@/types/auth';

/** The current `SessionState`; re-renders on sign-in, sign-out and refresh. */
export function useSession(): SessionState {
  return useSyncExternalStore(subscribeSession, getSessionState, getSessionState);
}
