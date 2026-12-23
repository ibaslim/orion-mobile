/**
 * Which server the app talks to: the company's own domain when one is in use, else Orion's, from the
 * environment. `services/tenant-domain.ts` checks, saves and loads it; this only holds it, so the
 * HTTP layer can read it without depending on a service.
 */
import { env } from '@/config/env';
import { normalizeDomain } from '@/utils/domain';

/** `host`: the company domain last connected to, kept while Orion's own server is in use. */
export type TenantDomain = { readonly host: string | null; readonly inUse: boolean };

/** Orion's own server, as shown to the user. */
export const ORION_HOST = normalizeDomain(env.apiUrl);

let current: TenantDomain = { host: null, inUse: false };
const listeners = new Set<() => void>();

export const getTenantDomain = () => current;

export function setTenantDomain(domain: TenantDomain) {
  current = domain;
  listeners.forEach((listener) => listener());
}

/** Also for anything kept from one server, which must be dropped when the server changes. */
export function subscribeTenantDomain(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** A company domain is always reached over HTTPS: passwords and tokens are sent to it. */
export const tenantUrl = (host: string) => `https://${host}`;

/** Origin of every API request, without a trailing slash. */
export const getServerUrl = () => (current.inUse && current.host ? tenantUrl(current.host) : env.apiUrl);
