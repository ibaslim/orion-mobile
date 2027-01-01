/**
 * Lookalike Scanner's records: registered domains spelled like the one searched for, and what was found on
 * each. The web's `LookalikeScannerComponent`, checked against the live server in December 2026.
 */
import { countryName } from '@/constants/countries';
import {
  dateText,
  firstOf,
  readEntities,
  sentence,
  valuesOf,
  type Entity,
  type EntityFact,
  type FactTone,
  type RawEntity,
} from '@/utils/entity';

type Status = { value: string; label: string; about: string; tone?: FactTone };

/** What a lookalike is used for, in the web's words and order: the worst first. */
const STATUSES: readonly Status[] = [
  { value: 'copy', label: 'Copy of your site', about: 'Its website looks like yours.', tone: 'danger' },
  { value: 'live_site', label: 'Live site', about: 'It has a website of its own.' },
  { value: 'mail_only', label: 'Mail only', about: 'It has no website, but it is set up for email.' },
  { value: 'parked', label: 'Parked', about: 'It is registered, but only shows a placeholder page.' },
  { value: 'redirects_to_you', label: 'Redirects to you', about: 'It leads to your own website.' },
  { value: 'no_website', label: 'No website', about: 'It is registered, but no website loads.' },
  { value: 'pending', label: 'Checking', about: 'Its website hasn’t been checked yet.', tone: 'muted' },
  { value: 'not_checked', label: 'Not checked', about: 'Its website wasn’t checked.', tone: 'muted' },
];
const NOT_CHECKED = STATUSES[STATUSES.length - 1];

export const LOOKALIKE_GROUPS: readonly { value: string; label: string }[] = STATUSES;

const RISKS = ['high', 'medium', 'low'];
const RISK_TONES: Record<string, FactTone> = { high: 'danger', medium: 'warning' };

const percent = (value: unknown) => (typeof value === 'number' ? `${Math.round(value)}%` : undefined);

/** "7 Nov 2026, 54 days ago". The age only while it is new: that is when it says something. */
function registered(raw: RawEntity): string | undefined {
  const date = dateText(firstOf(raw, 'creation_date'));
  const age = raw.age_days;
  if (!date || !raw.newly_registered || typeof age !== 'number') return date;
  return `${date}, ${age === 0 ? 'today' : age === 1 ? '1 day ago' : `${age} days ago`}`;
}

/** Where its website is. Nothing when none answered. */
function siteOf(raw: RawEntity, domain: string): { link?: string; leadsTo?: string } {
  const final = firstOf(raw, 'final_url');
  if (!final) return {};
  const host = final.replace(/^[a-z]+:\/\//i, '').split(/[/?#:]/)[0].toLowerCase();
  // One that leads elsewhere is still opened by its own address.
  return host === domain || host === `www.${domain}` ? { link: final } : { link: `https://${domain}/`, leadsTo: final };
}

function toLookalike(raw: RawEntity, fallbackId: string): Entity {
  const name = firstOf(raw, 'domain') ?? 'Unnamed domain';
  const status = STATUSES.find(({ value }) => value === raw.check_status) ?? NOT_CHECKED;
  const risk = firstOf(raw, 'risk');
  const riskTone = risk ? RISK_TONES[risk.toLowerCase()] : undefined;
  const { link, leadsTo } = siteOf(raw, name.toLowerCase());
  const date = registered(raw);
  const match = percent(raw.visual_similarity);
  const asksPassword = raw.has_password_form === true;
  const danger = status.tone === 'danger' || riskTone === 'danger' || asksPassword;

  const facts: [label: string, value: string | undefined, tone?: FactTone][] = [
    ['Status', status.label, status.tone],
    ['Risk', risk, riskTone],
    ['Warning', asksPassword ? 'Asks for a password' : undefined, 'danger'],
    ['Looks like yours', match],
    ['Same text as yours', percent(raw.content_similarity)],
    ['Page title', firstOf(raw, 'page_title')],
    ['Leads to', leadsTo],
    ['HTTP status', firstOf(raw, 'http_status')],
    ['Registered', date],
    ['Registrar', firstOf(raw, 'registrar')],
    ['Country', valuesOf(raw, 'country').map(countryName).join(', ')],
    ['Spelling', valuesOf(raw, 'technique').map(sentence).join(', ')],
  ];
  const known = facts.flatMap(([label, value, tone]): EntityFact[] => (value ? [{ label, value, tone }] : []));
  const lists: [title: string, key: string][] = [
    ['IP addresses', 'resolved_ips'],
    ['Mail servers', 'mx_records'],
    ['Name servers', 'nameservers'],
  ];
  return {
    id: name === 'Unnamed domain' ? fallbackId : name,
    name,
    kind: risk ? `${status.label} · ${sentence(risk)} risk` : status.label,
    flagged: danger,
    group: status.value,
    card: {
      note: risk && `${sentence(risk)} risk`,
      // No match at all says nothing, and would be on half the cards.
      about: [status.label, match !== '0%' && match && `Match ${match}`, asksPassword && 'Asks for a password']
        .filter(Boolean)
        .join(' · '),
      status: date ? `Registered ${date}` : 'Registered',
      tone: danger ? 'danger' : riskTone,
    },
    description: status.about,
    link,
    facts: known,
    topics: [],
    lists: lists.flatMap(([title, key]) => {
      const items = valuesOf(raw, key).map((value) => ({ value }));
      return items.length ? [{ title, items }] : [];
    }),
    raw,
  };
}

const resultOf = (answer: unknown): RawEntity => {
  const result = (answer as { result?: unknown } | null)?.result;
  return result && typeof result === 'object' ? (result as RawEntity) : {};
};

/** The lookalikes in an answer, the riskiest first, as on the web. */
export function readLookalikes(answer: unknown): Entity[] {
  const { lookalike_domains: found, lookalike_count: count } = resultOf(answer);
  const entities = readEntities({ result: found ?? (count === 0 ? [] : undefined) }, toLookalike);
  const place = ({ raw, group }: Entity) => {
    const risk = RISKS.indexOf(String(raw.risk).toLowerCase());
    return (
      (risk < 0 ? RISKS.length : risk) * 100 +
      (raw.technique === 'tld_swap' ? 0 : 10) +
      STATUSES.findIndex(({ value }) => value === group)
    );
  };
  return entities
    .map((entity) => ({ entity, at: place(entity) }))
    .sort((a, b) => a.at - b.at || a.entity.name.localeCompare(b.entity.name))
    .map(({ entity }) => entity);
}

/** What a running scan is doing. It is at 62% for about a minute in the first step, then counts the websites. */
export function lookalikeStep(answer: unknown): string {
  const { lookalike_domains: found } = resultOf(answer);
  const step = (answer as { step?: unknown } | null)?.step;
  if (step === 'checking_lookalike_domains') return 'Looking for registered lookalikes';
  if (step !== 'checking_websites') return 'Starting the scan';
  const all = Array.isArray(found) ? (found as RawEntity[]) : [];
  const checked = all.filter(({ check_status: status }) => status !== 'pending').length;
  return all.length ? `Checking websites, ${checked} of ${all.length}` : 'Checking websites';
}

/** What a finished scan couldn't do, so its results aren't taken for complete. */
export function lookalikeNotes(answer: unknown): string[] {
  const result = resultOf(answer);
  return [
    result.original_reachable === false &&
      'Your own website is parked or couldn’t be loaded, so copies of it couldn’t be looked for.',
    result.certificate_logs_searched === false &&
      'Certificate logs weren’t searched, so domains that only contain your name may be missing.',
  ].filter((note): note is string => Boolean(note));
}
