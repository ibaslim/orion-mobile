import Bitcoin from 'lucide-react-native/icons/bitcoin';
import MailCheck from 'lucide-react-native/icons/mail-check';
import MessageSquareWarning from 'lucide-react-native/icons/message-square-warning';
import PackageSearch from 'lucide-react-native/icons/package-search';
import UserSearch from 'lucide-react-native/icons/user-search';
import VenetianMask from 'lucide-react-native/icons/venetian-mask';

import { ENDPOINTS } from '@/constants/endpoints';
import type { IntelligenceModule } from '@/constants/modules';
import { CHECK_TITLES, LOOKUP_TITLES, type LookupKey } from '@/types/lookup';
import { isDomain, toDomain } from '@/utils/domain';
import { readEntities, toEntity, type Entity } from '@/utils/entity';
import type { ModuleRequirement } from '@/utils/licenses';
import { LOOKALIKE_GROUPS, lookalikeNotes, lookalikeStep, readLookalikes } from '@/utils/lookalike';
import { LISTING_ROWS, toSoftwareListing } from '@/utils/software-listing';

/**
 * An Entity Lookup module: one field to search, and records to open. They share their screen
 * (`components/lookup/lookup-screen.tsx`), search, details and exports, and differ only by their entry
 * here. To add one: its name in `types/lookup.ts`, its entry here, and a route file for its `href`.
 */
export type Lookup = {
  key: LookupKey;
  module: IntelligenceModule;
  /** Where it is asked for, and what is sent. A scan that takes a while is followed to its end. */
  path: string;
  body: (query: string) => unknown;
  /** The records in the server's answer. Throws when it isn't one: that must never look like "nothing found". */
  read: (answer: unknown) => Entity[];
  /** What a finished search couldn't do, shown over its records. */
  notes?: (answer: unknown) => string[];
  placeholder: string;
  /** What is searched for, from what was typed: the domain in a web address. */
  tidy?: (text: string) => string;
  /** Why the text can't be searched, before the server is asked. */
  check?: (query: string) => string | undefined;
  /** What a record is called. */
  noun: { one: string; many: string };
  /** The labels on its cards, when they are tables (`Entity.rows`): shown while searching. */
  cardRows?: readonly string[];
  /** Under the module's icon, before a search. */
  intro: { title: string; description: string };
  /** What to try when nothing is found. */
  noResults: string;
  /** The server sends this many at most, and has no further pages. */
  limit?: number;
  /** Records' links lead somewhere harmful: opening one asks first, with this. */
  linkWarning?: string;
  /** Tabs over the records, by their `group`. Only those with records are shown. */
  groups?: readonly { value: string; label: string }[];
  /** All records can be exported together, not only one by one. */
  exportsList?: boolean;
  /**
   * A scan of minutes, shown with a progress bar, its step and what it has found so far. `takes` completes
   * "This can take …". Only for scans that report real progress: the others stay at 5% until they are done.
   */
  long?: { takes: string; step: (answer: unknown) => string; pollMs: number; giveUpMs: number };
};

/** All of Entity Lookup needs this, on the web and at the server. */
const REQUIRES: ModuleRequirement = { flag: 'scanning' };

export const LOOKUPS: Record<LookupKey, Lookup> = {
  wanted: {
    key: 'wanted',
    module: { title: LOOKUP_TITLES.wanted, icon: UserSearch, requires: REQUIRES, href: '/module/wanted-list' },
    path: ENDPOINTS.lookup.wanted,
    body: (query) => ({ text: { query } }),
    read: (answer) => readEntities(answer, toEntity),
    placeholder: 'Search a name or alias',
    noun: { one: 'entity', many: 'entities' },
    intro: { title: 'Search the wanted list', description: 'Enter a name or alias to look someone up.' },
    noResults: 'Try the full name or a known alias.',
    limit: 100,
  },
  software: {
    key: 'software',
    module: {
      title: LOOKUP_TITLES.software,
      icon: PackageSearch,
      requires: REQUIRES,
      href: '/module/software-scanner',
    },
    path: ENDPOINTS.lookup.software,
    body: (name) => ({ text: { name } }),
    read: (answer) => readEntities(answer, toSoftwareListing),
    placeholder: 'Search a program or game',
    check: (query) => (query.length < 2 ? 'Enter at least 2 characters.' : undefined),
    noun: { one: 'listing', many: 'listings' },
    cardRows: LISTING_ROWS,
    intro: {
      title: 'Find unofficial copies',
      description: 'Enter a program or game to see where cracked or repackaged copies are offered.',
    },
    noResults: 'Try a shorter name, without the version.',
    linkWarning: 'It offers unofficial copies of software, which often carry malware. Don’t download anything from it.',
  },
  lookalike: {
    key: 'lookalike',
    module: {
      title: LOOKUP_TITLES.lookalike,
      icon: VenetianMask,
      requires: REQUIRES,
      href: '/module/lookalike-scanner',
    },
    path: ENDPOINTS.lookup.lookalike,
    // The address as the web writes it: the server finds an earlier scan by this exact text.
    body: (domain) => ({ domain: `https://${domain}/`, scanType: 'typosquatting_deep' }),
    read: readLookalikes,
    notes: lookalikeNotes,
    placeholder: 'Your domain, like example.com',
    tidy: (text) => toDomain(text).replace(/^www\./, ''),
    check: (domain) => (isDomain(domain) ? undefined : 'Enter a domain, like example.com.'),
    noun: { one: 'lookalike', many: 'lookalikes' },
    groups: LOOKALIKE_GROUPS,
    exportsList: true,
    long: { takes: 'a few minutes', step: lookalikeStep, pollMs: 4000, giveUpMs: 15 * 60 * 1000 },
    intro: {
      title: 'Find lookalikes of your domain',
      description: 'Enter your domain to find registered ones spelled like it, and which of them copy your website.',
    },
    noResults: 'No registered domain is spelled like this one.',
    linkWarning: 'It may imitate your website to steal passwords or spread malware. Don’t sign in or download anything there.',
  },
};

/** Answers with one result, so it has its own screen (`components/dkim/dkim-screen.tsx`). */
export const DKIM_CHECKER: IntelligenceModule = {
  title: CHECK_TITLES.dkim,
  icon: MailCheck,
  requires: REQUIRES,
  href: '/module/dkim-checker',
};

/** One result too (`components/text-analysis/text-screen.tsx`). */
export const TEXT_ANALYSIS: IntelligenceModule = {
  title: CHECK_TITLES['text-analysis'],
  icon: MessageSquareWarning,
  requires: REQUIRES,
  href: '/module/text-analysis',
};

/** One result too (`components/crypto/crypto-screen.tsx`). */
export const CRYPTO_SCANNER: IntelligenceModule = {
  title: CHECK_TITLES.crypto,
  icon: Bitcoin,
  requires: REQUIRES,
  href: '/module/crypto-scanner',
};

export const LOOKUP_MODULES: readonly IntelligenceModule[] = [
  LOOKUPS.wanted.module,
  LOOKUPS.software.module,
  LOOKUPS.lookalike.module,
  CRYPTO_SCANNER,
  DKIM_CHECKER,
  TEXT_ANALYSIS,
];
