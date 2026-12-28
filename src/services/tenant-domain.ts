/**
 * The company's own domain (e.g. `app.xyz.com`), set up on the web under Tenant Settings and chosen in
 * the app before signing in. It is kept until the user changes it, through sign-out too. Change it
 * only while signed out: a token belongs to the server that issued it.
 */
import { ENDPOINTS } from '@/constants/endpoints';
import { SETTING_KEYS } from '@/constants/storage-keys';
import { readSetting, writeSetting } from '@/lib/storage';
import { getTenantDomain, ORION_HOST, setTenantDomain, tenantUrl, type TenantDomain } from '@/lib/tenant-domain';
import { api, ApiError } from '@/services/api';
import { isDomain } from '@/utils/domain';

/** Someone is waiting on the check, and a mistyped domain may never answer. */
const CHECK = { auth: 'none', timeoutMs: 15_000, retries: 0 } as const;

/** Applies the saved choice. Call at startup, before anything is sent to the server. */
export async function loadTenantDomain() {
  const saved = await readSetting<Partial<TenantDomain>>(SETTING_KEYS.tenantDomain);
  if (typeof saved?.host !== 'string' || !isDomain(saved.host)) return;
  setTenantDomain({ host: saved.host, inUse: saved.inUse !== false });
}

/** Checks that Orion answers at `host`, then uses it from now on. Failures are errors on the `domain` field. */
export async function connectCompanyServer(host: string, signal?: AbortSignal) {
  if (host === ORION_HOST) throw domainError(host, "That's Orion's own address. Choose Orion above.");

  let response: { settings?: Record<string, unknown> } | undefined;
  try {
    response = await api.get(ENDPOINTS.settings, { ...CHECK, baseUrl: tenantUrl(host), signal });
  } catch (error) {
    if (!(error instanceof ApiError) || error.kind === 'aborted') throw error;
    throw domainError(host, failureMessage(error), error);
  }
  // Any website can answer; only Orion answers with its settings.
  if (typeof response?.settings?.app_name !== 'string') throw domainError(host, NOT_ORION);
  await save({ host, inUse: true });
}

/** Goes back to Orion's own server. The company's domain is remembered for next time. */
export const connectOrionServer = () => save({ ...getTenantDomain(), inUse: false });

/** Whether the server in use answers right now. */
export async function pingServer(signal: AbortSignal): Promise<boolean> {
  try {
    await api.get(ENDPOINTS.settings, { ...CHECK, signal });
    return true;
  } catch (error) {
    // Asked too often is still an answer.
    return error instanceof ApiError && error.code === 'RATE_LIMITED';
  }
}

async function save(domain: TenantDomain) {
  setTenantDomain(domain);
  try {
    await writeSetting(SETTING_KEYS.tenantDomain, domain);
  } catch (error) {
    // It still holds until the app closes; the user is only asked for it again.
    console.warn('Could not save the company domain.', error);
  }
}

const NOT_ORION = "This isn't an Orion address.";

function failureMessage(error: ApiError): string {
  if (error.kind === 'network') return "Can't reach this address. Check the spelling.";
  if (error.kind === 'timeout') return 'No answer. Try again.';
  if (error.code === 'RATE_LIMITED') return 'Too many tries. Wait a moment.';
  if (error.status !== undefined && error.status >= 500) return 'Not available right now. Try again later.';
  return NOT_ORION;
}

function domainError(host: string, message: string, cause?: ApiError) {
  return new ApiError({
    kind: cause?.kind ?? 'parse',
    code: cause?.code ?? 'PARSE',
    message,
    method: 'GET',
    url: tenantUrl(host),
    status: cause?.status,
    fieldErrors: { domain: message },
    cause,
  });
}
