import * as Clipboard from 'expo-clipboard';
import { useState, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { toast } from '@/services/toast';
import { formatDate, type Credential, type Field, type ResultBody, type SearchResult, type Severity } from '@/utils/search-results';

type BodyOf<K extends ResultBody['kind']> = Extract<ResultBody, { kind: K }>;

async function copy(value: string, what: string) {
  try {
    await Clipboard.setStringAsync(value);
    toast.success(`${what} copied`);
  } catch {
    toast.failure(`Couldn’t copy the ${what.toLowerCase()}`);
  }
}

/** A small muted heading inside a card ("Content", "AI Summary"), as the web app's cards label their parts. */
function Label({ children }: { children: string }) {
  return <Text className="text-xs font-medium text-content-muted">{children}</Text>;
}

/** An address in the accent colour, as the web app shows links; tapping copies it. */
function Address({ value, what = 'Link' }: { value: string; what?: string }) {
  return (
    <Pressable accessibilityRole="button" accessibilityHint={`Copies the ${what.toLowerCase()}`} onPress={() => void copy(value, what)}>
      <Text numberOfLines={1} ellipsizeMode="middle" className="text-[13px] text-sky-700 dark:text-sky-400">
        {value}
      </Text>
    </Pressable>
  );
}

/** A rounded tag, like the web app's content-type pills. */
function Pill({ label }: { label: string }) {
  return (
    <View className="rounded-full bg-surface-muted px-3 py-1">
      <Text numberOfLines={1} className="text-xs text-content-muted">
        {label}
      </Text>
    </View>
  );
}

/**
 * A labelled value in a fixed label column, mono so addresses and hashes line up down the card.
 * Tapping copies the value, as the web app's copy buttons do. `trailing` replaces the copy action.
 */
function FieldRow({ label, value, trailing }: { label: string; value: ReactNode; trailing?: ReactNode }) {
  return (
    <View className="min-h-6 flex-row items-center gap-3">
      <Text className="w-[84px] text-[13px] text-content-muted">{label}</Text>
      <View className="flex-1 flex-row items-center gap-2">{value}</View>
      {trailing}
    </View>
  );
}

function CopyField({ field }: { field: Field }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${field.label}: ${field.value}`}
      accessibilityHint="Copies the value"
      onPress={() => void copy(field.value, field.label)}
      className="-mx-2 rounded-lg px-2 py-1 active:bg-surface-muted">
      <FieldRow
        label={field.label}
        value={
          <Text numberOfLines={1} ellipsizeMode="middle" className="flex-1 font-mono text-[13px] text-content">
            {field.value}
          </Text>
        }
      />
    </Pressable>
  );
}

/** A dot and a word: the only colour a card uses besides links, kept for what needs attention. */
function Signal({ tone, label }: { tone: 'danger' | 'warning' | 'neutral'; label: string }) {
  const dot = tone === 'danger' ? 'bg-danger' : tone === 'warning' ? 'bg-toast-warning' : 'bg-content-muted';
  return (
    <View className="flex-row items-center gap-2">
      <View accessible={false} className={`size-2 rounded-full ${dot}`} />
      <Text className="text-[13px] font-medium text-content">{label}</Text>
    </View>
  );
}

const SEVERITY_TONE: Record<Severity, 'danger' | 'warning' | 'neutral'> = { high: 'danger', medium: 'warning', low: 'neutral' };

/**
 * A leaked login: the site it was saved for as the headline (with a count when the log names
 * several), then the login, the password hidden until asked for, the machine's IP and the log file.
 */
function CredentialBody({ credential }: { credential: Credential }) {
  const [revealed, setRevealed] = useState(false);
  const { domains, login, password } = credential;
  // With no site named, the login is the headline instead.
  const headline = domains[0] ?? login;
  const more = domains.length - 1;
  const fields = [
    domains[0] && login ? { label: 'Login', value: login } : undefined,
    credential.ip ? { label: 'IP', value: credential.ip } : undefined,
    credential.file ? { label: 'File', value: credential.file } : undefined,
  ].filter((field): field is Field => field !== undefined);

  return (
    <View className="gap-2">
      <View className="flex-row items-baseline gap-2">
        <Text selectable numberOfLines={1} className="shrink font-mono text-[15px] font-medium text-content">
          {headline}
        </Text>
        {more > 0 ? <Text className="text-[13px] tabular-nums text-content-muted">+{more} more</Text> : null}
      </View>
      <View className="gap-0.5">
        {password ? (
          <View className="py-1">
            <FieldRow
              label="Password"
              value={
                <Text selectable={revealed} numberOfLines={1} className="flex-1 font-mono text-[13px] text-content">
                  {revealed ? password : '••••••••'}
                </Text>
              }
              trailing={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
                  hitSlop={12}
                  onPress={() => setRevealed((shown) => !shown)}
                  className="-my-1.5 -mr-1.5 size-8 items-center justify-center rounded-lg active:bg-surface-muted">
                  <Icon icon={revealed ? ICONS.eyeOff : ICONS.eye} size={16} tone="muted" />
                </Pressable>
              }
            />
          </View>
        ) : null}
        {fields.map((field) => (
          <CopyField key={field.label} field={field} />
        ))}
      </View>
    </View>
  );
}

/** The web app's general card: the title, the matching extract, then the address as a link. */
function ReportBody({ body }: { body: BodyOf<'report'> }) {
  return (
    <View className="gap-1.5">
      <Text numberOfLines={2} className="text-[17px] font-semibold leading-6 text-content">
        {body.title}
      </Text>
      {body.snippet ? (
        <Text numberOfLines={3} className="text-sm leading-5 text-content-muted">
          {body.snippet}
        </Text>
      ) : (
        <Text className="text-sm text-content-muted">Description not available</Text>
      )}
      {body.address ? <Address value={body.address} /> : <Text className="text-[13px] text-content-muted">URL not available</Text>}
    </View>
  );
}

/**
 * An IP Threat Report entry, as the web app's: the threat type (a red dot for malware and phishing)
 * and the date, then rows for URL, Team, Attacker, IP(s) and Web Server, each copied when tapped.
 */
function CompromiseBody({ body, date }: { body: BodyOf<'compromise'>; date?: Date }) {
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between gap-3">
        <Signal tone={body.malicious ? 'danger' : 'neutral'} label={`IOC Threat · ${body.threat ?? 'Unknown'}`} />
        {date ? <Text className="text-[13px] tabular-nums text-content-muted">{formatDate(date)}</Text> : null}
      </View>
      <View className="gap-0.5 border-t border-border pt-1.5">
        {body.fields.map((field) => (
          <CopyField key={field.label} field={field} />
        ))}
      </View>
    </View>
  );
}

/** Embedded addresses under a label, at most three. */
function Links({ links }: { links: string[] }) {
  if (links.length === 0) return null;
  return (
    <View className="gap-1">
      <Label>Embedded URL</Label>
      {links.map((link) => (
        <Address key={link} value={link} />
      ))}
    </View>
  );
}

/** A social post, as the web app's: the author, the post's link, its content (in mono when it is code), hashtags and links. */
function PostBody({ body, url }: { body: BodyOf<'post'>; url?: string }) {
  return (
    <View className="gap-2">
      <View className="gap-0.5">
        <View className="flex-row items-center gap-2">
          <Icon icon={ICONS.user} size={16} tone="muted" />
          <Text numberOfLines={1} className="shrink text-[17px] font-semibold text-content">
            {body.author}
          </Text>
        </View>
        {url ? <Address value={url} /> : null}
      </View>
      {body.title ? (
        <Text numberOfLines={2} className="text-[15px] font-medium leading-6 text-content">
          {body.title}
        </Text>
      ) : null}
      {body.snippet ? (
        <View className="gap-1">
          <Label>{body.code ? 'Code snippet' : 'Content'}</Label>
          {body.code ? (
            <View className="rounded-lg bg-surface-muted px-3 py-2">
              <Text numberOfLines={4} className="font-mono text-xs leading-5 text-content">
                {body.snippet}
              </Text>
            </View>
          ) : (
            <Text numberOfLines={5} className="text-sm leading-5 text-content-muted">
              {body.snippet}
            </Text>
          )}
        </View>
      ) : null}
      {body.hashtags.length > 0 ? (
        <Text numberOfLines={1} className="text-[13px] text-sky-700 dark:text-sky-400">
          {body.hashtags.map((tag) => (tag.startsWith('#') ? tag : `#${tag}`)).join('  ')}
        </Text>
      ) : null}
      <Links links={body.links} />
    </View>
  );
}

/** A chat message, as the web app's: the channel, its link, the AI summary, embedded files, the message and links. */
function MessageBody({ body, url }: { body: BodyOf<'message'>; url?: string }) {
  return (
    <View className="gap-2">
      <View className="gap-0.5">
        <Text numberOfLines={1} className="text-[17px] font-semibold text-content">
          {body.channel}
        </Text>
        {url ? <Address value={url} /> : null}
      </View>
      {body.summary ? (
        <View className="gap-1 border-l-2 border-primary pl-3">
          <Label>AI Summary</Label>
          <Text numberOfLines={4} className="text-sm leading-5 text-content">
            {body.summary}
          </Text>
        </View>
      ) : null}
      {body.files.length > 0 ? (
        <View className="gap-1">
          <Label>Embedded Files</Label>
          {body.files.slice(0, 3).map((file) => (
            <View key={file} className="flex-row items-center gap-2">
              <Icon icon={ICONS.file} size={14} tone="muted" />
              <Text numberOfLines={1} ellipsizeMode="middle" className="shrink font-mono text-xs text-content">
                {file}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {body.snippet ? (
        <Text numberOfLines={body.summary ? 3 : 5} className="text-sm leading-5 text-content-muted">
          {body.snippet}
        </Text>
      ) : !body.summary ? (
        <Text className="text-sm text-content-muted">No content available</Text>
      ) : null}
      <Links links={body.links} />
    </View>
  );
}

/** One of the exploit card's figures: a label over a value, as the web app's Target / Evidence / PoC boxes. */
function Stat({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <View className={`gap-0.5 ${wide ? 'flex-[2]' : 'flex-1'}`}>
      <Text className="text-xs text-content-muted">{label}</Text>
      <Text numberOfLines={1} className="text-sm font-medium tabular-nums text-content">
        {value}
      </Text>
    </View>
  );
}

/**
 * An exploit, as the web app's: the risk (red for critical and high, amber for medium) and date, the
 * title, "source / host", the CVE/CWE ids (tap to copy), then Target, Evidence and PoC.
 */
function ExploitBody({ body, date }: { body: BodyOf<'exploit'>; date?: Date }) {
  return (
    <View className="gap-2.5">
      <View className="flex-row items-center justify-between gap-3">
        {body.risk && body.severity ? <Signal tone={SEVERITY_TONE[body.severity]} label={body.risk} /> : <View />}
        <Text className="text-[13px] tabular-nums text-content-muted">{date ? formatDate(date) : 'No date'}</Text>
      </View>
      <View className="gap-0.5">
        <Text numberOfLines={2} className="text-[17px] font-semibold leading-6 text-content">
          {body.title}
        </Text>
        {body.origin ? (
          <Text numberOfLines={1} ellipsizeMode="middle" className="text-[13px] text-content-muted">
            {body.origin}
          </Text>
        ) : null}
      </View>
      <View className="flex-row flex-wrap gap-1.5">
        {body.ids.length > 0 ? (
          body.ids.map((id) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={`${id}, copy`}
              onPress={() => void copy(id, 'ID')}
              className="rounded-md border border-border px-1.5 py-0.5 active:bg-surface-muted">
              <Text className="font-mono text-xs text-content">{id}</Text>
            </Pressable>
          ))
        ) : (
          <Pill label="Unmapped vulnerability" />
        )}
      </View>
      <View className="flex-row gap-3 rounded-xl bg-surface-muted px-3 py-2.5">
        <Stat label="Target" value={body.target ?? 'Unmapped target'} wide />
        <Stat label="Evidence" value={String(body.evidence)} />
        <Stat label="PoC" value={body.poc ? '1' : '0'} />
      </View>
    </View>
  );
}

function Body({ result }: { result: SearchResult }) {
  const { body } = result;
  switch (body.kind) {
    case 'credential':
      return <CredentialBody credential={body.credential} />;
    case 'compromise':
      return <CompromiseBody body={body} date={result.date} />;
    case 'post':
      return <PostBody body={body} url={result.url} />;
    case 'message':
      return <MessageBody body={body} url={result.url} />;
    case 'exploit':
      return <ExploitBody body={body} date={result.date} />;
    default:
      return <ReportBody body={body} />;
  }
}

/** Labelled facts under a rule ("Published on: Dec 7, 2026"), as the web app's card footers. Tor and I2P get an amber dot. */
function Footer({ result }: { result: SearchResult }) {
  if (result.meta.length === 0) return null;
  return (
    <View className="flex-row flex-wrap gap-x-4 gap-y-1.5 border-t border-border pt-3">
      {result.meta.map((field) => (
        <View key={field.label} className="flex-row items-center gap-1.5">
          <Text className="text-[13px] text-content-muted">{field.label}:</Text>
          {field.label === 'Network' && result.darknet ? (
            <View accessible={false} className="size-1.5 rounded-full bg-toast-warning" />
          ) : null}
          <Text className="text-[13px] tabular-nums text-content">{field.value}</Text>
        </View>
      ))}
    </View>
  );
}

/**
 * One finding, laid out as the web app's result cards: pills on top with the copy-link button, the
 * body for its kind, and a footer of labelled facts. The link button copies the source address
 * rather than opening it, as most are Tor addresses a phone browser can't open.
 */
export function ResultCard({ result }: { result: SearchResult }) {
  const { url } = result;
  const top = result.tags.length > 0 || (url && result.body.kind !== 'post' && result.body.kind !== 'message');

  return (
    <View className="gap-3 rounded-2xl border border-border bg-surface p-4">
      {top ? (
        <View className="flex-row items-start gap-2">
          <View className="flex-1 flex-row flex-wrap gap-1.5">
            {result.tags.slice(0, 4).map((tag) => (
              <Pill key={tag} label={tag} />
            ))}
          </View>
          {url ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Copy source link"
              hitSlop={12}
              onPress={() => void copy(url, 'Link')}
              className="-my-1 -mr-1.5 size-8 items-center justify-center rounded-lg active:bg-surface-muted">
              <Icon icon={ICONS.link} size={16} tone="muted" />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Body result={result} />
      <Footer result={result} />
    </View>
  );
}

/** A grey card the shape of a result, shown while results load. */
export function ResultCardPlaceholder() {
  return (
    <View accessible={false} className="gap-3 rounded-2xl border border-border bg-surface p-4">
      <View className="flex-row gap-2">
        <View className="h-6 w-20 rounded-full bg-surface-muted" />
        <View className="h-6 w-14 rounded-full bg-surface-muted" />
      </View>
      <View className="gap-2">
        <View className="h-4 w-4/5 rounded bg-surface-muted" />
        <View className="h-3 w-full rounded bg-surface-muted" />
        <View className="h-3 w-3/4 rounded bg-surface-muted" />
      </View>
    </View>
  );
}

