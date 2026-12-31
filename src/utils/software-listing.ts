import { dateText, firstOf, sentence, valuesOf, type Entity, type EntityFact, type RawEntity } from '@/utils/entity';

/**
 * "Listed on The Pirate Bay; section=Applications; group=x; seeders=2; match=1.00": the server puts where
 * and how a listing was found in one text. `rest` is what doesn't follow that form.
 */
function readFeatures(text: string) {
  const details = new Map<string, string>();
  const rest: string[] = [];
  let source: string | undefined;
  for (const part of text.split(';').map((item) => item.trim()).filter(Boolean)) {
    const [, site] = /^listed on (.+)$/i.exec(part) ?? [];
    const [, key, value] = /^([a-z_]+)=(.*)$/i.exec(part) ?? [];
    if (site) source = site;
    else if (key) details.set(key.toLowerCase(), value.trim());
    else rest.push(part);
  }
  return { source, details, rest: rest.join('; ') };
}

const siteOf = (link: string | undefined) => link?.replace(/^[a-z]+:\/\//i, '').replace(/^www\./i, '').split('/')[0];

/** "0.90" → "90%". */
function matchText(value: string | undefined): string | undefined {
  const share = Number(value);
  return value && share >= 0 && share <= 1 ? `${Math.round(share * 100)}%` : undefined;
}

const TORRENT_SITES = /^(bt4g|the pirate bay|rutor|torrents-csv|knaben)$/i;

/** What a listing is, told from where it was found: the server's own type is "pc_game" for everything. */
function listingType(source = '', section = ''): string | undefined {
  if (/^usenet/i.test(section)) return 'Usenet post';
  if (/^p2p/i.test(section)) return 'P2P release';
  if (/^scene/i.test(section) || /^predb/i.test(source)) return 'Scene release';
  if (/^crack status/i.test(section)) return 'Crack status';
  if (TORRENT_SITES.test(source)) return 'Torrent';
  return section ? sentence(section) : undefined;
}

/** The rows of a listing's card, from the Figma design. */
export const LISTING_ROWS = ['Name', 'Source', 'Type', 'First seen'] as const;

/** One place that offers a program or game, from `/api/dynamic/software` or `/api/dynamic/cracked`. */
export function toSoftwareListing(raw: RawEntity, fallbackId: string): Entity {
  const link = firstOf(raw, 'm_app_url');
  const { source = siteOf(link), details, rest } = readFeatures(valuesOf(raw, 'm_mod_features').join('; '));
  const title = firstOf(raw, 'm_app_name') ?? 'Unnamed listing';
  // The source is in the name too: "The Pirate Bay: Photoshop Plugin".
  const name = source && title.startsWith(`${source}: `) ? title.slice(source.length + 2).trim() || title : title;
  const version = firstOf(raw, 'm_version');
  const size = firstOf(raw, 'm_apk_size');
  const date = dateText(firstOf(raw, 'm_latest_date'));
  const packageId = firstOf(raw, 'm_package_id');
  const section = details.get('section');
  const status = details.get('status');
  const downloads = valuesOf(raw, 'm_download_link');

  // Its content type is left out: the server calls everything "pc_game", Photoshop too.
  const type = listingType(source, section);
  const card = { Name: name, Source: siteOf(link) ?? source, Type: type, 'First seen': date };

  const facts: [string, string | undefined][] = [
    ['Source', source],
    ['Type', type],
    ['Section', section],
    ['First seen', date],
    ['Version', version],
    ['Size', size],
    ['Release group', details.get('group')],
    ['Release status', status && sentence(status)],
    ['Seeders', details.get('seeders')],
    ['Name match', matchText(details.get('match'))],
    // For anything but an Android app the server makes one from the address.
    ['Package ID', packageId && !packageId.startsWith('http') ? packageId : undefined],
    ['Network', valuesOf(raw, 'm_network').map(sentence).join(', ')],
  ];
  return {
    id: packageId ?? link ?? fallbackId,
    name,
    kind: [source, section].filter(Boolean).join(' · '),
    rows: LISTING_ROWS.flatMap((label): EntityFact[] => {
      const value = card[label];
      return value ? [{ label, value }] : [];
    }),
    link,
    facts: facts.flatMap(([label, value]): EntityFact[] => (value ? [{ label, value }] : [])),
    topics: [],
    lists: downloads.length ? [{ title: 'Download links', items: downloads.map((value) => ({ value })) }] : [],
    summary: rest || undefined,
    raw,
  };
}
