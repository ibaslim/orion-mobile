/** Dot-separated labels ending in a name, so IP addresses, ports and `user@host` are turned down. */
const DOMAIN_PATTERN = /^(?=.{4,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])$/;

/** The bare domain in what someone typed or pasted: `https://App.xyz.com/login` gives `app.xyz.com`. */
export function normalizeDomain(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/\.$/, '');
}

/** The domain in what was typed: a web address or an email address will do. Subdomains are kept. */
export const toDomain = (input: string) => (normalizeDomain(input).split('@').pop() ?? '').replace(/:\d+$/, '');

export function isDomain(value: string): boolean {
  return DOMAIN_PATTERN.test(value);
}
