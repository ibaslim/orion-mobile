import { ENDPOINTS } from '@/constants/endpoints';
import { subscribeTenantDomain } from '@/lib/tenant-domain';
import { api } from '@/services/api';

/** The server's public settings the app uses (the web's `AppSettingsModel`). */
export type AppSettings = {
  /** The tenant's name, written into exports. */
  appName: string;
  /** Whether this server has AI features. */
  aiEnabled: boolean;
};

const DEFAULTS: AppSettings = { appName: 'Orion Intelligence', aiEnabled: true };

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

/** `GET /api/public`, fetched once. A failure gives the web's defaults and is asked again next time. */
export function getAppSettings(): Promise<AppSettings> {
  pending ??= api
    .get<{ settings?: Record<string, unknown> } | undefined>(ENDPOINTS.settings)
    .then((response) => {
      const settings = response?.settings ?? {};
      return {
        appName: String(settings.app_name ?? '').trim() || DEFAULTS.appName,
        aiEnabled: readAiEnabled(settings),
      };
    })
    .catch(() => {
      pending = null;
      return DEFAULTS;
    });
  return pending;
}
