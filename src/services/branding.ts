/**
 * Gives the app the look of the tenant whose server it uses: its name and logos, set on the web under
 * Tenant Settings and read from `GET /api/public`. The colours stay the app's own. The images are
 * downloaded to this phone and remembered per server, so the next launch starts in the tenant's look,
 * offline too. A server that can't be asked keeps the look saved for it; one never seen shows Orion's.
 */
import { Directory, File, Paths } from 'expo-file-system';
import { AppState, Platform } from 'react-native';

import { env } from '@/config/env';
import { SETTING_KEYS } from '@/constants/storage-keys';
import { ORION_BRANDING, setBranding } from '@/lib/branding';
import { readSetting, writeSetting } from '@/lib/storage';
import { getServerUrl, getTenantDomain, subscribeTenantDomain, tenantUrl } from '@/lib/tenant-domain';
import { isApiError } from '@/services/api';
import { fetchAppSettings, type AppSettings } from '@/services/app-settings';

const IMAGES = ['logo', 'wideLight', 'wideDark'] as const;
type ImageKey = (typeof IMAGES)[number];

/** File names, not paths: iOS moves the app's folder with every update. */
type SavedBranding = { appName: string; files: Partial<Record<ImageKey, string>> };

const folder = () => new Directory(Paths.document, 'branding');

let saved: Record<string, SavedBranding> = {};
let loaded = false;
/** Servers asked since the app opened. */
const synced = new Set<string>();

/** Applies the look saved for the server in use, then brings it up to date. Call at startup, once the server is known. */
export async function loadBranding() {
  const stored = await readSetting<Record<string, SavedBranding>>(SETTING_KEYS.branding);
  if (stored && typeof stored === 'object') saved = stored;
  for (const [server, entry] of Object.entries(saved)) {
    try {
      setBranding(server, fromSaved(entry));
    } catch (error) {
      console.warn(`Could not use the saved branding of ${server}.`, error);
      delete saved[server];
    }
  }
  loaded = true;
  void syncBranding();
}

subscribeTenantDomain(() => void syncBranding());

// Offline at launch: asked again when the user comes back to the app.
AppState.addEventListener('change', (state) => {
  if (state === 'active') void syncBranding();
});

/** Asks the server in use for its branding, once per run of the app. Call it when the server is known to answer. */
export async function syncBranding() {
  const server = getServerUrl();
  if (!loaded || synced.has(server)) return;
  synced.add(server);
  try {
    const settings = await fetchAppSettings();
    // The user moved to another server meanwhile, so the answer may be from either.
    if (getServerUrl() !== server) return void synced.delete(server);
    // The web runs in a browser, which keeps the images itself.
    if (Platform.OS === 'web') setBranding(server, { appName: settings.appName, ...settings.images });
    else await download(server, settings);
  } catch (error) {
    synced.delete(server);
    // Being offline is no fault: the saved look stays.
    if (!isApiError(error)) console.warn(`Could not update the branding of ${server}.`, error);
  }
}

async function download(server: string, settings: AppSettings) {
  const files: SavedBranding['files'] = {};
  folder().create({ intermediates: true, idempotent: true });
  await Promise.all(
    IMAGES.map(async (key) => {
      const url = settings.images[key];
      if (!url) return;
      const name = fileName(key, url);
      try {
        await fetchImage(url, name);
        files[key] = name;
      } catch (error) {
        // The others still count. This one keeps its last version and is tried again next time.
        const last = saved[server]?.files[key];
        if (last) files[key] = last;
        synced.delete(server);
        console.warn(`Could not download ${url}.`, error);
      }
    }),
  );
  const entry: SavedBranding = { appName: settings.appName, files };
  setBranding(server, fromSaved(entry));
  // Only the two servers the user can choose from are kept.
  const { host } = getTenantDomain();
  const kept = new Set([env.apiUrl, host ? tenantUrl(host) : null]);
  saved = Object.fromEntries(Object.entries({ ...saved, [server]: entry }).filter(([url]) => kept.has(url)));
  await writeSetting(SETTING_KEYS.branding, saved);
  deleteUnused();
}

/** The address changes with every new upload (`?v=`), so an image already here is up to date. */
async function fetchImage(url: string, name: string) {
  const target = new File(folder(), name);
  if (target.exists) return;
  // Kept apart until it is whole, so a download cut short is never taken for the image.
  const part = await File.downloadFileAsync(url, new File(Paths.cache, name), { idempotent: true });
  if (!part.size) throw new Error('The image is empty.');
  await part.move(target, { overwrite: true });
}

function deleteUnused() {
  const used = new Set(Object.values(saved).flatMap(({ files }) => Object.values(files)));
  for (const file of folder().list()) if (!used.has(file.name)) file.delete();
}

function fromSaved({ appName, files }: SavedBranding) {
  const uri = (key: ImageKey) => {
    const file = files[key] ? new File(folder(), files[key]) : null;
    return file?.exists ? file.uri : undefined;
  };
  return {
    appName: appName || ORION_BRANDING.appName,
    logo: uri('logo'),
    wideLight: uri('wideLight'),
    wideDark: uri('wideDark'),
  };
}

/** Told apart by the whole address, version included. */
function fileName(key: ImageKey, url: string) {
  let hash = 0;
  for (let i = 0; i < url.length; i++) hash = (Math.imul(hash, 31) + url.charCodeAt(i)) >>> 0;
  const extension = /\.(\w{2,4})(?:[?#]|$)/.exec(url.replace(/^https?:\/\/[^/]+/, ''))?.[1] ?? 'png';
  return `${key}-${hash.toString(36)}.${extension.toLowerCase()}`;
}
