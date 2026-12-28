import { ENDPOINTS } from '@/constants/endpoints';
import { getServerUrl, subscribeTenantDomain } from '@/lib/tenant-domain';
import { api } from '@/services/api';

/** The server's public settings the app uses (the web's `AppSettingsModel`). */
export type AppSettings = {
  /** The tenant's name, shown in the app and written into exports. */
  appName: string;
  /** Whether this server has AI features. */
  aiEnabled: boolean;
  /** Addresses of the logos the tenant uploaded: square, and wide for each theme. */
  images: { logo?: string; wideLight?: string; wideDark?: string };
};

const DEFAULTS: AppSettings = { appName: 'Orion Intelligence', aiEnabled: true, images: {} };

let pending: Promise<AppSettings> | null = null;
// Another server has its own settings.
subscribeTenantDomain(() => {
  pending = null;
});

/** As the web reads it: the setting itself, else the one in `meta_info`, else on. */
function readAiEnabled(settings: Record<string, unknown>): boolean {
  const value = settings.ai_endpoint_enabled;
  if (value !== undefined) return value === true || value === '1';
  try {
    const meta = JSON.parse(String(settings.meta_info || '{}')) as Record<string, unknown> | null;
    if (typeof meta?.S_AI_ENDPOINT_ENABLED === 'boolean') return meta.S_AI_ENDPOINT_ENABLED;
  } catch {}
  return DEFAULTS.aiEnabled;
}

/** The address of an image the tenant uploaded. Orion's own (`…_default.png`) are already in the app. */
function readImage(value: unknown, server: string): string | undefined {
  const path = String(value ?? '').trim();
  if (!path || /_default\.\w+(?:[?#]|$)/.test(path)) return undefined;
  if (path.startsWith('https://')) return path;
  return path.startsWith('/') && !path.startsWith('//') ? server + path : undefined;
}

/** `GET /api/public`, fetched once per server. A failure is asked again next time. */
export function fetchAppSettings(): Promise<AppSettings> {
  const server = getServerUrl();
  pending ??= api
    .get<{ settings?: Record<string, unknown> } | undefined>(ENDPOINTS.settings, { auth: 'none' })
    .then((response) => {
      const settings = response?.settings ?? {};
      return {
        appName: String(settings.app_name ?? '').trim() || DEFAULTS.appName,
        aiEnabled: readAiEnabled(settings),
        images: {
          logo: readImage(settings.logo_url, server),
          wideLight: readImage(settings.logo_wide_light, server),
          wideDark: readImage(settings.logo_wide_dark, server),
        },
      };
    })
    .catch((error: unknown) => {
      pending = null;
      throw error;
    });
  return pending;
}

/** The same, with the web's defaults when the server can't be asked. */
export const getAppSettings = (): Promise<AppSettings> => fetchAppSettings().catch(() => DEFAULTS);
