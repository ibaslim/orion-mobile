/** Orion API paths. Keep server routes here instead of as strings inside services. */
export const ENDPOINTS = {
  auth: {
    /** POST, form-encoded. Returns a token, or a 2FA challenge. */
    token: '/api/token',
    twoFactorVerify: '/api/token/2fa/verify',
    demo: '/api/token/demo',
    /** Exchanges the current, still valid access token for a new one. */
    refresh: '/api/token/refresh',
    logout: '/api/logout',
    signup: '/api/signup',
    /** Emails a new verification link. The server's path is misspelled ("verificaion"); keep it as is. */
    resendVerification: '/api/signup/verificaion',
    /** POST <path>/<verification_token> */
    verifyEmail: '/api/verify',
    forgotPassword: '/api/forgot',
    /** Resets 2FA and password with a recovery key. */
    recover: '/api/recover',
    updatePassword: '/api/updatePassword',
  },
  search: {
    suggest: '/api/search/suggest',
    autocomplete: '/api/search/autocomplete',
    consolidated: '/api/search/consolidated',
    consolidatedIoc: '/api/search/consolidated/ioc',
  },
} as const;
