import * as Clipboard from 'expo-clipboard';
import { useState, type ReactNode } from 'react';
import { Platform, Pressable, ScrollView, Share, View } from 'react-native';

import { router } from 'expo-router';

import { Appear } from '@/components/ui/appear';
import { Chevron } from '@/components/ui/chevron';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Icon } from '@/components/ui/icon';
import { Pulse } from '@/components/ui/pulse';
import { Text } from '@/components/ui/text';
import type { AppIcon } from '@/types/ui';
import { ICONS } from '@/constants/icons';
import { STAGGER_MS } from '@/constants/motion';
import { hasReport } from '@/services/report';
import { toast } from '@/services/toast';
import {
  formatDate,
  confidenceScore,
  isMatch,
  type Credential,
  type Field,
  type ResultBody,
  type SearchResult,
  type Severity,
  type RecordGroup,
} from '@/utils/search-results';

type BodyOf<K extends ResultBody['kind']> = Extract<ResultBody, { kind: K }>;

async function copy(value: string, what: string) {
  try {
    await Clipboard.setStringAsync(value);
    toast.success(`${what} copied`);
  } catch {
    toast.failure(`Couldn’t copy the ${what.toLowerCase()}`);
  }
}

/**
 * Opens the phone's share sheet with a link. iOS takes it as `url` (so apps get a link, not text);
 * Android only reads `message`. Closing the sheet without sharing is not an error.
 */
async function shareLink(url: string) {
  try {
    await Share.share(Platform.OS === 'ios' ? { url } : { message: url });
  } catch {
    toast.failure('Couldn’t open sharing');
  }
}

/** A small muted heading inside a card ("Content", "AI Summary"), as the web app's cards label their parts. */
function Label({ children }: { children: string }) {
  return <Text className="text-xs font-medium text-content-muted">{children}</Text>;
}

/** An address in the accent colour, as the web app shows links; tapping copies it. */
function Address({ value, what = 'Link' }: { value: string; what?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={`Copies the ${what.toLowerCase()}`}
      onPress={() => void copy(value, what)}>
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

const SEVERITY_TONE: Record<Severity, 'danger' | 'warning' | 'neutral'> = {
  high: 'danger',
  medium: 'warning',
  low: 'neutral',
};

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
      {body.address ? (
        <Address value={body.address} />
      ) : (
        <Text className="text-[13px] text-content-muted">URL not available</Text>
      )}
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
        {date ? <Text className="text-[13px] text-content-muted">{formatDate(date)}</Text> : null}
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

/** An address without its scheme, as shown under a post's author. */
const shortUrl = (url: string) =>
  url
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');

/**
 * A social post, as the web app's: the author under an initial, the post's link (tap to copy), the
 * title, the post itself as a quote (mono when it is code), hashtags and embedded links.
 */
function PostBody({ body, url }: { body: BodyOf<'post'>; url?: string }) {
  // Many posts (Mastodon) are titled with their own first line, cut short: shown once, in the quote.
  const squash = (value: string) => value.replace(/\s+/g, ' ').trim().toLowerCase();
  const title =
    body.title && body.snippet && squash(body.snippet).startsWith(squash(body.title).slice(0, 40))
      ? undefined
      : body.title;
  // The post's own address often comes back as an embedded link; it is already under the author.
  const links = body.links.filter((link) => !url || shortUrl(link) !== shortUrl(url));
  const initial =
    body.author
      .replace(/[^\p{L}\p{N}]/gu, '')
      .charAt(0)
      .toUpperCase() || '?';
  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <View accessible={false} className="size-9 items-center justify-center rounded-full bg-surface-muted">
          <Text className="text-sm font-semibold text-content-muted">{initial}</Text>
        </View>
        <View className="flex-1 gap-0.5">
          <Text numberOfLines={1} className="text-[15px] font-semibold text-content">
            {body.author}
          </Text>
          {url ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Post link: ${url}`}
              accessibilityHint="Copies the link"
              hitSlop={6}
              onPress={() => void copy(url, 'Link')}>
              <Text numberOfLines={1} ellipsizeMode="middle" className="text-[13px] text-content-muted">
                {shortUrl(url)}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {title ? (
        <Text numberOfLines={2} className="text-[15px] font-medium leading-5 text-content">
          {title}
        </Text>
      ) : null}

      {body.snippet ? (
        body.code ? (
          <View className="gap-1.5">
            <Label>Code snippet</Label>
            <View className="rounded-lg bg-surface-muted px-3 py-2">
              <Text numberOfLines={4} className="font-mono text-xs leading-5 text-content">
                {body.snippet}
              </Text>
            </View>
          </View>
        ) : (
          // The post's own words, set off as a quote.
          <View className="border-l-2 border-border pl-3">
            <Text numberOfLines={5} className="text-sm leading-5 text-content-muted">
              {body.snippet}
            </Text>
          </View>
        )
      ) : null}

      {body.hashtags.length > 0 ? (
        <Text numberOfLines={1} className="text-[13px] text-content-muted">
          {body.hashtags.map((tag) => (tag.startsWith('#') ? tag : `#${tag}`)).join('   ')}
        </Text>
      ) : null}

      {links.length > 0 ? (
        <View className="gap-1">
          <Label>Embedded URL</Label>
          {links.map((link) => (
            <Pressable
              key={link}
              accessibilityRole="button"
              accessibilityLabel={`Embedded link: ${link}`}
              accessibilityHint="Copies the link"
              onPress={() => void copy(link, 'Link')}
              className="-mx-2 flex-row items-center gap-2 rounded-lg px-2 py-1 active:bg-surface-muted">
              <Icon icon={ICONS.link} size={14} tone="muted" />
              <Text
                numberOfLines={1}
                ellipsizeMode="middle"
                className="flex-1 text-[13px] text-sky-700 dark:text-sky-400">
                {shortUrl(link)}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Icons for a post's facts, so its footer reads as a row of stats rather than labels. */
const POST_STAT_ICONS: Record<string, AppIcon> = {
  'Message Date': ICONS.calendar,
  Views: ICONS.eye,
};

/** A post's date and views: an icon and a figure each, under a rule. (Its comment count is left out.) */
function PostStats({ meta, action }: { meta: Field[]; action?: ReactNode }) {
  const stats = meta.filter((field) => field.label in POST_STAT_ICONS);
  if (stats.length === 0 && !action) return null;
  return (
    <FooterRow action={action}>
      {stats.map((field) => (
        <View
          key={field.label}
          accessible
          accessibilityLabel={`${field.label}: ${field.value}`}
          className="flex-row items-center gap-1.5">
          {POST_STAT_ICONS[field.label] ? <Icon icon={POST_STAT_ICONS[field.label]} size={14} tone="muted" /> : null}
          <Text className="text-[13px] text-content-muted">
            {field.label === 'Message Date' && field.value === 'Not available' ? 'No date' : field.value}
          </Text>
        </View>
      ))}
    </FooterRow>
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

/** Copies a record's source link: most are addresses a phone browser can't open. */
function CopyLinkButton({ url }: { url: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Copy source link"
      hitSlop={12}
      onPress={() => void copy(url, 'Link')}
      className="-my-1 -mr-1.5 size-8 items-center justify-center rounded-lg active:bg-surface-muted">
      <Icon icon={ICONS.link} size={16} tone="muted" />
    </Pressable>
  );
}

/**
 * An exploit, with the web card's facts: the risk when the source rates it (red for critical and
 * high, amber for medium) and the date beside the link button, the title, the source, the CVE/CWE
 * ids (tap to copy), then the target. Evidence and PoC are in the footer (`ExploitFacts`).
 */
function ExploitBody({ body, date, url }: { body: BodyOf<'exploit'>; date?: Date; url?: string }) {
  return (
    <View className="gap-2.5">
      <View className="flex-row items-center gap-3">
        {body.risk && body.severity ? <Signal tone={SEVERITY_TONE[body.severity]} label={body.risk} /> : null}
        <Text className="flex-1 text-[13px] text-content-muted">{date ? formatDate(date) : 'No date'}</Text>
        {url ? <CopyLinkButton url={url} /> : null}
      </View>
      <View className="gap-1">
        <Text numberOfLines={3} className="text-[17px] font-semibold leading-6 text-content">
          {body.title}
        </Text>
        {body.origin ? (
          <Text numberOfLines={1} className="text-[13px] text-content-muted">
            {body.origin}
          </Text>
        ) : null}
      </View>
      {body.ids.length > 0 ? (
        <View className="flex-row flex-wrap gap-1.5">
          {body.ids.map((id) => (
            <Pressable
              key={id}
              accessibilityRole="button"
              accessibilityLabel={`${id}, copy`}
              hitSlop={4}
              onPress={() => void copy(id, 'ID')}
              className="rounded-md border border-border px-2 py-1 active:bg-surface-muted">
              <Text className="font-mono text-xs text-content">{id}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
      {body.target ? (
        <View className="flex-row gap-2">
          <Text className="text-[13px] text-content-muted">Target</Text>
          <Text numberOfLines={1} className="flex-1 text-[13px] text-content">
            {body.target}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** An exploit's footer: how much evidence comes with it, and whether that includes a proof of concept. */
function ExploitFacts({ body, action }: { body: BodyOf<'exploit'>; action?: ReactNode }) {
  return (
    <FooterRow action={action}>
      <Text className="text-[13px] text-content-muted">
        Evidence <Text className="text-content">{body.evidence}</Text>
      </Text>
      <Text className="text-[13px] text-content-muted">
        PoC <Text className="text-content">{body.poc ? 'Yes' : 'No'}</Text>
      </Text>
    </FooterRow>
  );
}

/** A value the search looked for: the one colour a record card uses, a quiet green as on the web. */
const MATCH_TINT = 'bg-emerald-50 dark:bg-emerald-400/10';
const MATCH_TEXT = 'text-emerald-800 dark:text-emerald-200';
const NO_TERMS: readonly string[] = [];

/** Which of a card's passwords the user has asked to see, and the dialog that asks first, as the web does. */
type Reveal = { shown: ReadonlySet<string>; ask: (key: string) => void };

function usePasswordReveal() {
  const [shown, setShown] = useState<ReadonlySet<string>>(new Set());
  const [asking, setAsking] = useState<string | null>(null);
  const dialog = (
    <ConfirmDialog
      visible={asking !== null}
      onClose={() => setAsking(null)}
      title="Show this password?"
      message="It stays on screen until you leave the results."
      confirmLabel="Show password"
      onConfirm={() => {
        if (asking) setShown((current) => new Set(current).add(asking));
      }}
    />
  );
  return { reveal: { shown, ask: setAsking } satisfies Reveal, dialog };
}

/** A password: dots and "Tap to show" until the user confirms, then the password. */
function Secret({ value, shown, matched }: { value: string; shown: boolean; matched?: boolean }) {
  return shown ? (
    <Text selectable className={`flex-1 font-mono text-[13px] leading-5 ${matched ? MATCH_TEXT : 'text-content'}`}>
      {value}
    </Text>
  ) : (
    <View className="flex-1 flex-row items-center gap-3">
      <Text className="font-mono text-[13px] tracking-widest text-content">••••••••</Text>
      <Text className="text-xs text-content-muted">Tap to show</Text>
    </View>
  );
}

/** One value of a group: tap to copy, or for a password, tap to ask to see it. Matched values are tinted. */
function GroupValue({
  group,
  value,
  matched,
  revealed,
  onReveal,
}: {
  group: RecordGroup;
  value: string;
  matched: boolean;
  revealed: boolean;
  onReveal: () => void;
}) {
  const hidden = group.secret && !revealed;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        hidden ? `${group.label}, hidden` : `${group.label}: ${value}${matched ? ', matches your search' : ''}`
      }
      accessibilityHint={hidden ? 'Asks to show it' : 'Copies the value'}
      onPress={() => (hidden ? onReveal() : void copy(value, group.label))}
      className={`flex-row items-center gap-3 rounded-lg px-3 py-2 ${matched ? MATCH_TINT : 'active:bg-surface-muted'}`}>
      {group.secret ? (
        <Secret value={value} shown={revealed} matched={matched} />
      ) : (
        <Text selectable className={`flex-1 font-mono text-[13px] leading-5 ${matched ? MATCH_TEXT : 'text-content'}`}>
          {value}
        </Text>
      )}
    </Pressable>
  );
}

/**
 * The record's other fields (the web's "Metadata Telemetry Array"), closed until asked for: a row of
 * groups with their counts (a dot marks a group holding a match), the open group's values, then
 * `children` (a stealer record's raw line).
 */
function RecordDetails({
  groups,
  terms,
  reveal,
  children,
}: {
  groups: RecordGroup[];
  terms: readonly string[];
  reveal: Reveal;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(groups[0]?.key);
  const group = groups.find((item) => item.key === active) ?? groups[0];
  const fields = groups.reduce((sum, item) => sum + item.values.length, 0);

  return (
    <View className="gap-3 border-t border-border pt-3">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        className="-mx-2 flex-row items-center gap-2 rounded-lg px-2 py-1 active:bg-surface-muted">
        <Text className="text-[13px] font-medium text-content">Record details</Text>
        <Text className="flex-1 text-[13px] text-content-muted">
          {fields > 0 ? `${fields} ${fields === 1 ? 'value' : 'values'}` : ''}
        </Text>
        <Chevron open={open} />
      </Pressable>

      {open ? (
        <Appear from={-6} className="gap-4">
          {group ? (
            <View className="gap-2">
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1.5">
                {groups.map((item) => {
                  const on = item.key === group.key;
                  const hasMatch = !item.secret && item.values.some((value) => isMatch(value, terms));
                  return (
                    <Pressable
                      key={item.key}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${item.label}, ${item.values.length}${hasMatch ? ', matches your search' : ''}`}
                      onPress={() => setActive(item.key)}
                      className={`h-8 flex-row items-center gap-1.5 rounded-lg border px-3 ${on ? 'border-border bg-surface-muted' : 'border-transparent active:bg-surface-muted'}`}>
                      {hasMatch ? <View className="size-1.5 rounded-full bg-emerald-500" /> : null}
                      <Text className={`text-[13px] ${on ? 'font-medium text-content' : 'text-content-muted'}`}>
                        {item.label}
                      </Text>
                      <Text className="text-xs text-content-muted">{item.values.length}</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
              <View className="gap-1">
                {group.values.map((value, index) => {
                  const key = `${group.key}-${index}`;
                  return (
                    <GroupValue
                      key={key}
                      group={group}
                      value={value}
                      matched={!group.secret && isMatch(value, terms)}
                      revealed={reveal.shown.has(key)}
                      onReveal={() => reveal.ask(key)}
                    />
                  );
                })}
              </View>
            </View>
          ) : null}
          {children}
        </Appear>
      ) : null}
    </View>
  );
}

/**
 * IOC Threats, one shape for every index (the web's expanded threat row): the title, the domain in
 * mono, the description (tinted when it holds what was searched).
 */
function ThreatBody({ body, terms }: { body: BodyOf<'threat'>; terms: readonly string[] }) {
  const described = body.description && isMatch(body.description, terms);
  return (
    <View className="gap-3">
      <View className="gap-1">
        <Text numberOfLines={2} className="text-[15px] font-semibold leading-5 text-content">
          {body.title}
        </Text>
        {body.domain ? (
          <Text numberOfLines={1} className="font-mono text-[13px] text-content-muted">
            {body.domain}
          </Text>
        ) : null}
      </View>
      {body.description ? (
        <View className={described ? `rounded-lg px-3 py-2 ${MATCH_TINT}` : undefined}>
          <Text numberOfLines={4} className={`text-sm leading-5 ${described ? MATCH_TEXT : 'text-content-muted'}`}>
            {body.description}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

/** A labelled row of a stealer record: tap to copy, tinted when it holds what was searched. */
function MatchField({ field, terms }: { field: Field; terms: readonly string[] }) {
  const matched = isMatch(field.value, terms);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${field.label}: ${field.value}${matched ? ', matches your search' : ''}`}
      accessibilityHint="Copies the value"
      onPress={() => void copy(field.value, field.label)}
      className={`-mx-2 rounded-lg px-2 py-1 ${matched ? MATCH_TINT : 'active:bg-surface-muted'}`}>
      <FieldRow
        label={field.label}
        value={
          <Text
            numberOfLines={1}
            ellipsizeMode="middle"
            className={`flex-1 font-mono text-[13px] ${matched ? MATCH_TEXT : 'text-content'}`}>
            {field.value}
          </Text>
        }
      />
    </Pressable>
  );
}

/**
 * A stealer record, as the web's expanded row: the site as the headline (with a count when the log
 * names several) and the web's confidence score; then the login, IP and password (hidden until the
 * user confirms), or a card's or session's facts.
 */
function CredentialBody({
  credential,
  terms,
  reveal,
}: {
  credential: Credential;
  terms: readonly string[];
  reveal: Reveal;
}) {
  const { domains, login, password, facts } = credential;
  // With no site named, the login (or a card's first fact) is the headline instead.
  const headline = domains[0] ?? login ?? facts[0]?.value ?? 'Unnamed record';
  const more = domains.length - 1;
  const score = confidenceScore(credential.confidence, terms);
  const rows = [
    ...(credential.kind === 'login' && domains[0] && login ? [{ label: 'Login', value: login }] : []),
    ...(credential.ip ? [{ label: 'IP', value: credential.ip }] : []),
    ...facts,
  ];

  return (
    <View className="gap-2">
      <View className="flex-row items-baseline gap-2">
        <Text
          selectable
          numberOfLines={1}
          className={`shrink font-mono text-[15px] font-medium ${isMatch(headline, terms) ? MATCH_TEXT : 'text-content'}`}>
          {headline}
        </Text>
        {more > 0 ? <Text className="text-[13px] text-content-muted">+{more} more</Text> : null}
        <Text
          accessibilityLabel={`Confidence ${score} percent`}
          className="ml-auto text-xs text-content-muted">
          Confidence {score}%
        </Text>
      </View>
      <View className="gap-0.5">
        {rows.map((field) => (
          <MatchField key={field.label} field={field} terms={terms} />
        ))}
        {password ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={reveal.shown.has('identity') ? `Password: ${password}` : 'Password, hidden'}
            accessibilityHint={reveal.shown.has('identity') ? 'Copies the password' : 'Asks to show it'}
            onPress={() => (reveal.shown.has('identity') ? void copy(password, 'Password') : reveal.ask('identity'))}
            className="-mx-2 rounded-lg px-2 py-1 active:bg-surface-muted">
            <FieldRow label="Password" value={<Secret value={password} shown={reveal.shown.has('identity')} />} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

/**
 * The log line as it was found, in mono. Its password is dots until the user has shown one, as
 * the web's "Raw Trace Buffer". When the record names no password that can be found in the line, the
 * line may still hold one, so all of it stays hidden until the user confirms.
 */
function RawLine({ credential, reveal }: { credential: Credential; reveal: Reveal }) {
  const { raw, password } = credential;
  if (!raw) return null;
  const revealed = reveal.shown.size > 0;
  if (!revealed && !(password && raw.includes(password))) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Raw line, hidden"
        accessibilityHint="Asks to show it"
        onPress={() => reveal.ask('raw')}
        className="gap-1.5 active:opacity-60">
        <Label>Raw line</Label>
        <View className="flex-row rounded-lg bg-surface-muted px-3 py-2">
          <Secret value={raw} shown={false} />
        </View>
      </Pressable>
    );
  }
  const masked = revealed || !password ? raw : raw.split(password).join('••••••••');
  return (
    <View className="gap-1.5">
      <Label>Raw line</Label>
      <View className="rounded-lg bg-surface-muted px-3 py-2">
        <Text
          selectable={revealed}
          numberOfLines={12}
          className="font-mono text-xs leading-5 text-content">
          {masked}
        </Text>
      </View>
    </View>
  );
}

function Body({ result, terms, reveal }: { result: SearchResult; terms: readonly string[]; reveal: Reveal }) {
  const { body } = result;
  switch (body.kind) {
    case 'threat':
      return <ThreatBody body={body} terms={terms} />;
    case 'credential':
      return <CredentialBody credential={body.credential} terms={terms} reveal={reveal} />;
    case 'compromise':
      return <CompromiseBody body={body} date={result.date} />;
    case 'post':
      return <PostBody body={body} url={result.url} />;
    case 'message':
      return <MessageBody body={body} url={result.url} />;
    case 'exploit':
      return <ExploitBody body={body} date={result.date} url={result.url} />;
    default:
      return <ReportBody body={body} />;
  }
}

/** Labelled facts under a rule ("Published on: Dec 7, 2026"), as the web app's card footers. Tor and I2P get an amber dot. */
function Footer({ result, action }: { result: SearchResult; action?: ReactNode }) {
  if (result.meta.length === 0 && !action) return null;
  return (
    <FooterRow action={action}>
      {result.meta.map((field) => (
        <View key={field.label} className="flex-row items-center gap-1.5">
          <Text className="text-[13px] text-content-muted">{field.label}:</Text>
          {field.label === 'Network' && result.darknet ? (
            <View accessible={false} className="size-1.5 rounded-full bg-toast-warning" />
          ) : null}
          <Text className="text-[13px] text-content">{field.value}</Text>
        </View>
      ))}
    </FooterRow>
  );
}

/** A card's footer under a rule: its facts, wrapping, and an action (Report) on the right. */
function FooterRow({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <View className="flex-row items-center gap-3 border-t border-border pt-3">
      <View className="flex-1 flex-row flex-wrap gap-x-5 gap-y-1.5">{children}</View>
      {action}
    </View>
  );
}

/** Opens a record's full report, as a blue text link: the card itself does too, this makes it plain. */
function ReportButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="View report"
      hitSlop={12}
      onPress={onPress}
      className="-my-1 flex-row items-center gap-0.5 rounded-md py-1 active:opacity-60">
      <Text className="text-[13px] font-medium text-sky-700 dark:text-sky-400">View report</Text>
      <Text className="text-[13px] font-medium text-sky-700 dark:text-sky-400">›</Text>
    </Pressable>
  );
}

/**
 * One finding, laid out as the web app's result cards: pills on top with the copy-link button, the
 * body for its kind, and a footer of labelled facts. The link button copies the source address
 * rather than opening it, as most are Tor addresses a phone browser can't open.
 */
export function ResultCard({
  result,
  terms = NO_TERMS,
}: {
  result: SearchResult;
  /** What was searched, to mark matches. */ terms?: readonly string[];
}) {
  const { url, body, reportId, reportType } = result;
  // Social and chat records open their full report, from the card or its footer button.
  const openReport =
    reportId && hasReport(reportType)
      ? () => router.push({ pathname: '/report/[type]/[id]', params: { type: reportType, id: reportId } })
      : undefined;
  const reportAction = openReport ? <ReportButton onPress={openReport} /> : undefined;
  const { reveal, dialog } = usePasswordReveal();
  // Threats and stealer records carry their date up top, next to their pill, as the web's table rows do.
  const topDate =
    (body.kind === 'threat' || body.kind === 'credential') && result.date ? formatDate(result.date) : undefined;
  const groups = body.kind === 'threat' ? body.groups : body.kind === 'credential' ? body.credential.groups : undefined;
  const hasRaw = body.kind === 'credential' && !!body.credential.raw;
  // Exploits have no pills: their link button sits in the body's first row instead of one of its own.
  const top =
    body.kind !== 'exploit' && (result.tags.length > 0 || (url && body.kind !== 'post' && body.kind !== 'message'));

  const content = (
    <>
      {top ? (
        <View className="flex-row items-start gap-2">
          <View className="flex-1 flex-row flex-wrap items-center gap-1.5">
            {result.tags.slice(0, 4).map((tag) => (
              <Pill key={tag} label={tag} />
            ))}
            {topDate ? <Text className="text-xs text-content-muted">{topDate}</Text> : null}
          </View>
          {url && body.kind !== 'post' ? (
            <CopyLinkButton url={url} />
          ) : null}
          {url && body.kind === 'post' ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Share post link"
              hitSlop={12}
              onPress={() => void shareLink(url)}
              className="-my-1 -mr-1.5 size-8 items-center justify-center rounded-lg active:bg-surface-muted">
              <Icon icon={ICONS.share} size={16} tone="muted" />
            </Pressable>
          ) : null}
        </View>
      ) : null}

      <Body result={result} terms={terms} reveal={reveal} />
      {body.kind === 'post' ? (
        <PostStats meta={result.meta} action={reportAction} />
      ) : body.kind === 'exploit' ? (
        <ExploitFacts body={body} action={reportAction} />
      ) : (
        <Footer result={result} action={reportAction} />
      )}
      {groups && (groups.length > 0 || hasRaw) ? (
        <RecordDetails groups={groups} terms={terms} reveal={reveal}>
          {body.kind === 'credential' ? <RawLine credential={body.credential} reveal={reveal} /> : null}
        </RecordDetails>
      ) : null}
      {dialog}
    </>
  );

  // The card's own buttons (share, copy, Report) still act on their own.
  if (openReport) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityHint="Opens the full report"
        onPress={openReport}
        className="gap-3 rounded-2xl border border-border bg-surface p-4 active:bg-surface-muted">
        {content}
      </Pressable>
    );
  }
  return <View className="gap-3 rounded-2xl border border-border bg-surface p-4">{content}</View>;
}

/** Cards that fade in as a list first shows; the rest are drawn off screen, before they are scrolled to. */
const APPEARING_ROWS = 6;

/** A card as a row of a results list: the first few come in one after the other. */
export function ResultRow({ index, ...props }: { index: number; result: SearchResult; terms?: readonly string[] }) {
  // Decided once: the row's place changes as cards are added above it, and that must not rebuild it.
  const [delay] = useState(index < APPEARING_ROWS ? index * STAGGER_MS : null);
  if (delay === null) return <ResultCard {...props} />;
  return (
    <Appear delay={delay}>
      <ResultCard {...props} />
    </Appear>
  );
}

/** A grey card the shape of a result, shown while results load. */
export function ResultCardPlaceholder() {
  return (
    <View accessible={false} className="rounded-2xl border border-border bg-surface p-4">
      <Pulse className="gap-3">
        <View className="flex-row gap-2">
          <View className="h-6 w-20 rounded-full bg-surface-muted" />
          <View className="h-6 w-14 rounded-full bg-surface-muted" />
        </View>
        <View className="gap-2">
          <View className="h-4 w-4/5 rounded bg-surface-muted" />
          <View className="h-3 w-full rounded bg-surface-muted" />
          <View className="h-3 w-3/4 rounded bg-surface-muted" />
        </View>
      </Pulse>
    </View>
  );
}
