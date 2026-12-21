import { useSession } from '@/hooks/use-session';
import { useAccessPreview } from '@/lib/access-preview';
import type { AccessUser } from '@/utils/access';

/** Nobody signed in, as while signing out: no licences, so nothing that needs one is open. */
const NOBODY: AccessUser = { role: 'member', licenses: [] };

/**
 * The signed-in user as the rules in `utils/access.ts` take it. In a development build with an access
 * preview on, the previewed user type instead.
 */
export function useAccessUser(): AccessUser {
  const state = useSession();
  const preview = useAccessPreview();
  if (state.status !== 'signed_in') return NOBODY;
  return preview ? preview.user : state.session;
}
