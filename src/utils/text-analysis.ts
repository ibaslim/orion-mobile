/**
 * Text Analysis: whether a message looks like spam, and whether its links are harmful. The web's
 * `text-analysis` component, checked against the live server in January 2027.
 */
type Loose = Record<string, unknown>;
const asRecord = (value: unknown): Loose =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Loose) : {};
const asList = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/** The web's limit. The server takes more, but reads only the start of a long text for spam. */
export const MAX_TEXT = 5_000;

export type LinkCheck = {
  url: string;
  /** Undefined when the server didn't say. */
  safe?: boolean;
  /** What the server calls it: "malware". */
  label?: string;
  certainty?: string;
};

export type TextReport = {
  spam: boolean;
  spamCertainty?: string;
  links: LinkCheck[];
  /** The server found something, whatever it was. */
  dangerous: boolean;
  /** Only the start of the text was checked for spam. */
  cut: boolean;
};

/** 0.9999 → "99%". Never 100%: it is a model's guess. */
function certaintyOf(value: unknown): string | undefined {
  if (typeof value !== 'number' || !(value >= 0 && value <= 1)) return undefined;
  return `${Math.min(Math.floor(value * 100), 99)}%`;
}

/** A link written without "http": "www.example.com", "bit.ly/abc", or made harmless as "hxxp://example[.]com". */
const BARE_LINK = /(^|[\s(<"'])((?:hxxps?:\/\/|www\.)[^\s<>"']+|(?:[a-z0-9-]+(?:\.|\[\.\]))+[a-z]{2,}\/[^\s<>"']*)/gi;

/**
 * The text as it is sent, its bare links made whole: the server only finds those that start with "http",
 * and text messages often leave that out.
 */
export const withWholeLinks = (text: string): string =>
  text.trim().replace(BARE_LINK, (_, before: string, link: string) => {
    const address = link.replace(/\[\.\]/g, '.').replace(/^hxxp/i, 'http');
    return `${before}${/^https?:\/\//i.test(address) ? '' : 'http://'}${address}`;
  });

/** Throws when there is no verdict in the answer: that must never look like "nothing found". */
export function readTextReport(answer: unknown): TextReport {
  const { status, error_message: problem, spam: spamPart, url_results: urls, verdict, truncated } = asRecord(answer);
  if (status === 'error') throw new Error(textOf(problem) || 'The text couldn’t be checked. Try again.');
  const spam = asRecord(spamPart);
  const { safe } = asRecord(verdict);
  if (typeof spam.is_spam !== 'boolean' || typeof safe !== 'boolean') {
    throw new Error('The server’s answer couldn’t be read. Try again.');
  }
  const links = asList(urls).flatMap((item): LinkCheck[] => {
    const { url, is_safe: isSafe, label, confidence } = asRecord(item);
    if (!textOf(url)) return [];
    return [
      {
        url: textOf(url),
        safe: typeof isSafe === 'boolean' ? isSafe : undefined,
        label: textOf(label) || undefined,
        certainty: certaintyOf(confidence),
      },
    ];
  });
  return {
    spam: spam.is_spam,
    spamCertainty: certaintyOf(spam.confidence),
    // The harmful ones first.
    links: [...links.filter((link) => link.safe === false), ...links.filter((link) => link.safe !== false)],
    dangerous: !safe || spam.is_spam || links.some((link) => link.safe === false),
    cut: truncated === true,
  };
}

export const unsafeCount = ({ links }: TextReport): number => links.filter((link) => link.safe === false).length;

/** One word for the message, and how sure the server is of it. A message that isn't spam can still have a harmful link. */
export function textVerdict(report: TextReport): { verdict: string; certainty?: string } {
  const { spam, spamCertainty, links, dangerous } = report;
  if (spam) return { verdict: 'Spam', certainty: spamCertainty };
  // The harmful links are first.
  if (unsafeCount(report)) return { verdict: 'Unsafe URL', certainty: links[0].certainty };
  return dangerous ? { verdict: 'Unsafe' } : { verdict: 'Not spam', certainty: spamCertainty };
}

export const linkLabel = ({ safe, label }: LinkCheck): string =>
  safe === undefined ? 'Not checked' : safe ? 'Looks safe' : label?.toLowerCase().includes('phish') ? 'Phishing' : label === 'malware' ? 'Malware' : 'Unsafe';

/** The result as one flat record, for its exports. */
export function toTextExport(text: string, report: TextReport): Record<string, unknown> {
  const { verdict, certainty } = textVerdict(report);
  return {
    verdict,
    confidence: certainty,
    total_urls: report.links.length,
    unsafe_urls: unsafeCount(report),
    urls: report.links.map((link) => [linkLabel(link), link.certainty, link.url].filter(Boolean).join(' - ')),
    text,
  };
}
