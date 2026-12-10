import type { SymbolIcon } from '@/types/ui';

/** Icons used by the shared UI components. */
export const ICONS = {
  user: { sf: 'person', md: 'person' },
  lock: { sf: 'lock', md: 'lock' },
  mail: { sf: 'envelope', md: 'mail' },
  key: { sf: 'key', md: 'key' },
  shield: { sf: 'checkmark.shield', md: 'verified_user' },
  eye: { sf: 'eye', md: 'visibility' },
  eyeOff: { sf: 'eye.slash', md: 'visibility_off' },
  search: { sf: 'magnifyingglass', md: 'search' },
  error: { sf: 'exclamationmark.circle', md: 'error' },
  back: { sf: 'chevron.left', md: 'arrow_back' },
  chevronRight: { sf: 'chevron.right', md: 'chevron_right' },
  check: { sf: 'checkmark.circle', md: 'check_circle' },
  copy: { sf: 'doc.on.doc', md: 'content_copy' },
  company: { sf: 'building.2', md: 'business' },
  location: { sf: 'mappin.and.ellipse', md: 'location_on' },
  trash: { sf: 'trash', md: 'delete' },
  signOut: { sf: 'rectangle.portrait.and.arrow.right', md: 'logout' },
} as const satisfies Record<string, SymbolIcon>;
