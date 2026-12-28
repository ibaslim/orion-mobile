/**
 * How each server's tenant presents itself: its name and logos. `services/branding.ts` loads,
 * downloads and saves it; this only holds it, for the screens to read.
 */
import { getServerUrl, subscribeTenantDomain } from '@/lib/tenant-domain';

export type Branding = {
  readonly appName: string;
  /** Images on this phone. Missing when the tenant hasn't set its own: the app then draws Orion's. */
  readonly logo?: string;
  readonly wideLight?: string;
  readonly wideDark?: string;
};

export const ORION_BRANDING: Branding = { appName: 'Orion Intelligence' };

const byServer = new Map<string, Branding>();
const listeners = new Set<() => void>();

/** Of the server in use, unless another is named. */
export const getBranding = (serverUrl = getServerUrl()): Branding => byServer.get(serverUrl) ?? ORION_BRANDING;

export function setBranding(serverUrl: string, branding: Branding) {
  byServer.set(serverUrl, branding);
  listeners.forEach((listener) => listener());
}

/** Called when a server's branding changes, and when another server is used. */
export function subscribeBranding(listener: () => void) {
  listeners.add(listener);
  const stopDomain = subscribeTenantDomain(listener);
  return () => {
    listeners.delete(listener);
    stopDomain();
  };
}
