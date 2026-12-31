import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, View } from 'react-native';

import { AiSummaryCard } from '@/components/report/ai-summary-card';
import { ExportSheet } from '@/components/report/export-sheet';
import { Appear } from '@/components/ui/appear';
import { Button } from '@/components/ui/button';
import { Chevron } from '@/components/ui/chevron';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Icon } from '@/components/ui/icon';
import { Markdown } from '@/components/ui/markdown';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { CTI_GRAPH } from '@/constants/modules';
import { useAccessUser } from '@/hooks/use-access';
import { useAiSummary } from '@/hooks/use-ai-summary';
import { openGraph } from '@/lib/open-graph';
import { toast } from '@/services/toast';
import type { AppIcon } from '@/types/ui';
import { moduleAccess } from '@/utils/access';
import type { ReportList } from '@/utils/report';
import type { ReportSource } from '@/utils/report-export';

export async function copy(value: string, what: string) {
  try {
    await Clipboard.setStringAsync(value);
    toast.success(`${what} copied`);
  } catch {
    toast.failure(`Couldn’t copy the ${what.toLowerCase()}`);
  }
}

/** An address without its scheme or trailing slash. */
export const shortUrl = (url: string) =>
  url
    .replace(/^[a-z]+:\/\//i, '')
    .replace(/^www\./i, '')
    .replace(/\/$/, '');

/** Tor and I2P addresses won't open in a phone browser: those are copied instead. */
export function canOpen(url: string): boolean {
  if (!/^https?:\/\//i.test(url)) return false;
  try {
    // Lower case first: React Native's URL finds no host after an upper-case "HTTPS://".
    return !/\.(onion|i2p)\.?$/.test(new URL(url.toLowerCase()).hostname);
  } catch {
    return false;
  }
}

/**
 * A record's address as the browser needs it. Feeds often send it bare ("example.com/login"), which
 * gets "https://" as on the web. Tor and I2P addresses, and text that isn't an address, stay as sent.
 */
function browserLink(link: string): string {
  const bare = /^[^\s/?#@:]+\.[^\s/?#@:]+(:\d+)?([/?#]|$)/.test(link);
  const full = bare ? `https://${link}` : link;
  return canOpen(full) ? full : link;
}

/** A Metadata value is cut here on screen (tapping copies it whole): forum posts hold whole pages. */
const VALUE_PREVIEW = 1_500;
const preview = (value: string) => (value.length > VALUE_PREVIEW ? `${value.slice(0, VALUE_PREVIEW)}…` : value);

/** The raw record's lines drawn at a time: a long one all at once slows the view down. */
const JSON_LINES = 150;
/** A raw value is cut here on screen (copying gives it whole). */
const JSON_VALUE_PREVIEW = 600;
/** Indent per level, in points. */
const JSON_INDENT = 12;

export function Pill({ label }: { label: string }) {
  return (
    <View className="rounded-full bg-surface-muted px-3 py-1">
      <Text numberOfLines={1} className="text-xs text-content-muted">
        {label}
      </Text>
    </View>
  );
}

/** A section heading, with an optional line under it saying what the section holds. */
export function Heading({ title, hint }: { title: string; hint?: string }) {
  return (
    <View className="gap-0.5">
      <Text accessibilityRole="header" className="text-[15px] font-semibold text-content">
        {title}
      </Text>
      {hint ? <Text className="text-[13px] leading-5 text-content-muted">{hint}</Text> : null}
    </View>
  );
}

/** One of the actions under the title: an icon over a short label, in an even row. */
export function Action({
  icon,
  label,
  hint,
  onPress,
}: {
  icon: AppIcon;
  label: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      onPress={onPress}
      className="min-h-14 flex-1 items-center justify-center gap-1 rounded-xl px-1 py-2 border border-border bg-surface active:bg-surface-muted">
      <Icon icon={icon} size={18} tone="muted" />
      <Text numberOfLines={1} className="text-xs font-medium text-content">
        {label}
      </Text>
    </Pressable>
  );
}

/** A labelled value in the facts list: tap to copy. Links are in the accent colour. */
export function FactRow({ label, value, link, last }: { label: string; value: string; link?: boolean; last: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      accessibilityHint="Copies the value"
      onPress={() => void copy(value, label)}
      className={`flex-row gap-4 px-4 py-3 active:bg-surface-muted ${last ? '' : 'border-b border-border'}`}>
      <Text className="w-28 text-[13px] text-content-muted">{label}</Text>
      <Text
        numberOfLines={link ? 1 : 4}
        ellipsizeMode={link ? 'middle' : 'tail'}
        className={`flex-1 text-[13px] leading-5 ${link ? 'text-sky-700 dark:text-sky-400' : 'text-content'}`}>
        {link ? shortUrl(value) : value}
      </Text>
    </Pressable>
  );
}

/**
 * The web's "Metadata": the record's lists as tabs with their counts, open from the start. Text
 * tabs (content, summary) read as paragraphs; the others as rows that copy on tap.
 */
export function Metadata({ lists }: { lists: ReportList[] }) {
  const [open, setOpen] = useState(true);
  const [active, setActive] = useState(lists[0]?.key);
  /** A link in the text, waiting for a yes: its label can say anything, so the address is shown first. */
  const [link, setLink] = useState<string | null>(null);
  const list = lists.find((item) => item.key === active) ?? lists[0];
  if (!list) return null;

  return (
    <View className="gap-3">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        className="flex-row items-start gap-3">
        <View className="flex-1">
          <Heading title="Metadata" hint="Detected entities, extracted sections and structured attributes" />
        </View>
        <View className="pt-0.5">
          <Chevron open={open} />
        </View>
      </Pressable>

      {open ? (
        <Appear from={-6} className="gap-3">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-1.5">
            {lists.map((item) => {
              const on = item.key === list.key;
              return (
                <Pressable
                  key={item.key}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={`${item.label}, ${item.values.length}`}
                  onPress={() => setActive(item.key)}
                  className={`h-8 flex-row items-center gap-1.5 rounded-lg border px-3 ${on ? 'border-border bg-surface' : 'border-transparent active:bg-surface-muted'}`}>
                  <Text className={`text-[13px] ${on ? 'font-medium text-content' : 'text-content-muted'}`}>
                    {item.label}
                  </Text>
                  <Text className="text-xs text-content-muted">{item.values.length}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {list.key === 'm_org' || list.key === 'm_person' ? (
            <Text className="text-[13px] leading-5 text-content-muted">
              Names of people, organizations and entities are found separately, so the lists may overlap
            </Text>
          ) : null}

          <View className="overflow-hidden rounded-2xl border border-border bg-surface">
            {list.markdown ? (
              <View className="p-4">
                <Markdown
                  source={list.markdown}
                  onLink={(url) => (canOpen(url) ? setLink(url) : void copy(url, 'Link'))}
                  onCopyCode={(code) => void copy(code, 'Code')}
                />
              </View>
            ) : list.prose ? (
              <View className="gap-3 p-4">
                {list.values.map((value, index) => (
                  <Text key={index} selectable className="text-sm leading-6 text-content">
                    {preview(value)}
                  </Text>
                ))}
              </View>
            ) : (
              list.values.map((value, index) => (
                <Pressable
                  key={index}
                  accessibilityRole="button"
                  accessibilityHint="Copies the value"
                  onPress={() => void copy(value, list.label)}
                  className={`px-4 py-3 active:bg-surface-muted ${index === list.values.length - 1 ? '' : 'border-b border-border'}`}>
                  <Text className="text-[13px] leading-5 text-content">{preview(value)}</Text>
                </Pressable>
              ))
            )}
          </View>
          {list.markdown ? (
            <ConfirmDialog
              visible={link !== null}
              onClose={() => setLink(null)}
              title="Open this link?"
              message={link ?? undefined}
              confirmLabel="Open link"
              onConfirm={() => {
                if (link) void openLink(link);
              }}
            />
          ) : null}
        </Appear>
      ) : null}
    </View>
  );
}

/** The colour of a JSON value, by its type. Brackets are muted. */
function jsonTone(value: string): string {
  if (value.startsWith('"')) return 'text-emerald-700 dark:text-emerald-400';
  if (/^[[\]{}]/.test(value)) return 'text-content-muted';
  return 'text-amber-700 dark:text-amber-400';
}

/** One line of indented JSON. The indent is padding, so a long value wraps under itself. */
function JsonLine({ line }: { line: string }) {
  const [, indent = '', key = '', rest = ''] = /^( *)("[^"\\]*": )?([^]*)$/.exec(line) ?? [];
  const comma = rest.endsWith(',');
  const value = comma ? rest.slice(0, -1) : rest;
  const cut = value.length > JSON_VALUE_PREVIEW;
  return (
    <View style={{ paddingLeft: (indent.length / 2) * JSON_INDENT }}>
      <Text selectable className="font-mono text-xs leading-5 text-content-muted">
        {key ? <Text className="text-sky-700 dark:text-sky-400">{key.slice(0, -2)}</Text> : null}
        {key ? ': ' : null}
        <Text className={jsonTone(value)}>{cut ? `${value.slice(0, JSON_VALUE_PREVIEW)}…"` : value}</Text>
        {comma ? ',' : null}
      </Text>
    </View>
  );
}

/** Indented JSON (`JSON.stringify` with 2 spaces), coloured, with more lines drawn on request. */
function JsonView({ json }: { json: string }) {
  const [shown, setShown] = useState(JSON_LINES);
  const lines = json.split('\n');
  const left = lines.length - shown;
  const shortened = lines.slice(0, shown).some((line) => line.length > JSON_VALUE_PREVIEW);
  return (
    <View className="gap-3 rounded-2xl border border-border bg-surface-muted p-4">
      {/* Level with the first line, which is only a bracket. */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Copy JSON"
        accessibilityHint="Copies the whole record"
        hitSlop={14}
        onPress={() => void copy(json, 'Report JSON')}
        className="absolute right-4 top-4 z-10 active:opacity-60">
        <Icon icon={ICONS.copy} size={16} tone="muted" />
      </Pressable>
      <View>
        {lines.slice(0, shown).map((line, index) => (
          <JsonLine key={index} line={line} />
        ))}
      </View>
      {left > 0 ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => setShown((count) => count + JSON_LINES)}
          className="h-10 items-center justify-center rounded-xl border border-border bg-surface active:opacity-60">
          <Text className="text-[13px] font-medium text-content">
            {`Show more (${left} ${left === 1 ? 'line' : 'lines'} left)`}
          </Text>
        </Pressable>
      ) : null}
      {shortened ? (
        <Text className="text-xs text-content-muted">Long values are cut short here. Copying gives the whole record.</Text>
      ) : null}
    </View>
  );
}

/** The record as the server sent it, closed until asked for. */
export function RawRecord({ json }: { json: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View className="gap-3">
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        className="flex-row items-center gap-3">
        <View className="flex-1">
          <Heading title="Raw record" hint="The report as the server sent it, in JSON" />
        </View>
        <Chevron open={open} />
      </Pressable>
      {open ? (
        <Appear from={-6}>
          <JsonView json={json} />
        </Appear>
      ) : null}
    </View>
  );
}

/** Shares a link with the system sheet. */
export async function shareLink(link: string) {
  try {
    await Share.share(Platform.OS === 'ios' ? { url: link } : { message: link });
  } catch {
    toast.failure('Couldn’t open sharing');
  }
}

/** Opens a link in the browser; Tor and I2P links (and failures) are copied instead. */
export async function openLink(link: string) {
  if (!canOpen(link)) return void copy(link, 'Link');
  try {
    await Linking.openURL(link);
  } catch {
    await Clipboard.setStringAsync(link).catch(() => undefined);
    toast.warning('Couldn’t open the browser, so the link was copied');
  }
}

/**
 * The report's actions, under its title: Export, AI summary, Open (Copy for a dark web link) and Share in one
 * row, the CTI graph under it when the licence has it, and the summary below them once asked for. The raw record has its own copy button. Opening an `unsafe` link asks first.
 */
export function ReportActions({
  source,
  title,
  link,
  what,
  unsafe = false,
}: {
  source: ReportSource;
  title: string;
  link?: string;
  what: string;
  unsafe?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [exporting, setExporting] = useState(false);
  const target = link ? browserLink(link) : '';
  /** Tor and I2P links can't open in a phone browser: the button copies them, and says so. */
  const opens = canOpen(target);
  // As on the web, a reported site has no text to summarize.
  const { m_content: content } = source.raw;
  const graph = moduleAccess(useAccessUser(), CTI_GRAPH.requires).allowed;
  const summary = useAiSummary(source.type !== 'defacement' && typeof content === 'string' ? content : '');
  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        <Action
          icon={ICONS.download}
          label="Export"
          hint="Exports the report as PDF, JSON or CSV"
          onPress={() => setExporting(true)}
        />
        {summary.available ? (
          <Action icon={ICONS.ai} label="AI summary" hint="Summarizes the report with AI" onPress={summary.run} />
        ) : null}
        {link ? (
          <Action
            icon={opens ? ICONS.openExternal : ICONS.copy}
            label={opens ? 'Open' : 'Copy'}
            hint={opens ? `Opens the ${what} in the browser` : 'Copies the link: it can’t open on a phone'}
            onPress={() => (unsafe && opens ? setAsking(true) : void openLink(target))}
          />
        ) : null}
        {link ? (
          <Action
            icon={ICONS.share}
            label="Share"
            hint={`Shares the ${what} link`}
            onPress={() => void shareLink(link)}
          />
        ) : null}
      </View>
      {graph ? (
        <Button
          label="Open CTI graph"
          icon={CTI_GRAPH.icon}
          variant="secondary"
          onPress={() => openGraph({ kind: 'report', id: source.id }, title)}
        />
      ) : null}
      {summary.state.status === 'idle' ? null : (
        <View className="pt-2">
          <AiSummaryCard
            state={summary.state}
            onRetry={summary.run}
            onCopy={(value, name) => void copy(value, name)}
          />
        </View>
      )}
      <ExportSheet visible={exporting} onClose={() => setExporting(false)} source={source} title={title} />
      {link && unsafe ? (
        <ConfirmDialog
          visible={asking}
          onClose={() => setAsking(false)}
          title="Open this site?"
          message="It was reported as hacked or malicious. Opening it could harm your device or expose your IP address."
          confirmLabel="Open site"
          tone="danger"
          onConfirm={() => void openLink(target)}
        />
      ) : null}
    </View>
  );
}

/** A code block, scrolling sideways, under its heading. */
export function CodeBlock({ code }: { code: string }) {
  return (
    <View className="gap-2">
      <Heading title="Code snippet" />
      <ScrollView horizontal className="rounded-2xl bg-surface-muted" contentContainerClassName="p-4">
        <Text selectable className="font-mono text-xs leading-5 text-content">
          {code}
        </Text>
      </ScrollView>
    </View>
  );
}
