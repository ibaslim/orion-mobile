/** Names of the secrets kept with lib/secure-storage (letters, digits, "." "-" "_" only). Changing one loses the saved value. */
export const SECURE_STORAGE_KEYS = {
  /** The signed-in user's access token. */
  accessToken: 'orion.auth.access_token',
  /** The last session the server returned, so the app can open offline. */
  session: 'orion.auth.session',
} as const;

/** File names of the plain settings kept with lib/storage.ts. Add a key here before using a new setting. */
export const SETTING_KEYS = {
  theme: 'theme',
  profileVisible: 'profile-visible',
  /** The company's own domain and whether it is in use, chosen before signing in. */
  tenantDomain: 'tenant-domain',
  /** The name and downloaded logos of each server used (services/branding.ts). */
  branding: 'branding',
} as const;
