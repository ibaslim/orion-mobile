/** Public API of the HTTP layer. Import from '@/services/api', not from the files inside. */
export { api } from './client';
export { ApiError, getErrorMessage, isApiError } from './errors';
export type { ApiErrorCode, ApiErrorKind } from './errors';
export {
  clearSession,
  getAccessToken,
  getSessionState,
  refreshSession,
  restoreSession,
  subscribeSession,
  updateSession,
} from './session';
