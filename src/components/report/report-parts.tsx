import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, Share, Text, View } from 'react-native';

import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import { toast } from '@/services/toast';
import type { SymbolIcon } from '@/types/ui';
import type { ReportList } from '@/utils/report';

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
    return !/\.(onion|i2p)$/i.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

/** A Metadata value is cut here on screen (tapping copies it whole): forum posts hold whole pages. */
const VALUE_PREVIEW = 1_500;
const preview = (value: string) => (value.length > VALUE_PREVIEW ? `${value.slice(0, VALUE_PREVIEW)}…` : value);

/** The raw record is cut here on screen (copying gives it whole): a long one slows the view down. */
const JSON_PREVIEW = 20_000;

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
  icon: SymbolIcon;
  label: string;
  hint: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityHint={hint}
      onPress={onPress}
      className="h-10 flex-1 flex-row items-center justify-center gap-2 rounded-xl border border-border bg-surface active:bg-surface-muted">
      <Icon icon={icon} size={16} tone="muted" />
      <Text className="text-[13px] font-medium text-content">{label}</Text>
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
        <View className="pt-0.5" style={open ? { transform: [{ rotate: '180deg' }] } : undefined}>
          <Icon icon={ICONS.chevronDown} size={18} tone="muted" />
        </View>
      </Pressable>

      {open ? (
        <View className="gap-3">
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
                  <Text className="text-xs tabular-nums text-content-muted">{item.values.length}</Text>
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
            {list.prose ? (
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
        </View>
      ) : null}
    </View>
  );
}

/** The record as the server sent it, closed until asked for, with a copy button. */
export function RawRecord({ json }: { json: string }) {
  const [open, setOpen] = useState(false);
  const cut = json.length > JSON_PREVIEW;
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
        <View style={open ? { transform: [{ rotate: '180deg' }] } : undefined}>
          <Icon icon={ICONS.chevronDown} size={18} tone="muted" />
        </View>
      </Pressable>
      {open ? (
        <View className="gap-2 rounded-2xl border border-border bg-surface-muted p-4">
          <Text selectable className="font-mono text-xs leading-5 text-content">
            {cut ? `${json.slice(0, JSON_PREVIEW)}\n…` : json}
          </Text>
          {cut ? (
            <Text className="text-xs text-content-muted">Cut short here. Copy it to get the whole record.</Text>
          ) : null}
        </View>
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
    void copy(link, 'Link');
  }
}

/** Share, Open and Copy JSON, under a report's title. Opening an `unsafe` link asks first. */
export function ReportActions({
  link,
  json,
  what,
  unsafe = false,
}: {
  link?: string;
  json: string;
  what: string;
  unsafe?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  return (
    <View className="flex-row gap-2">
      {link ? (
        <Action
          icon={ICONS.share}
          label="Share"
          hint={`Shares the ${what} link`}
          onPress={() => void shareLink(link)}
        />
      ) : null}
      {link ? (
        <Action
          icon={ICONS.openExternal}
          label="Open"
          hint={canOpen(link) ? `Opens the ${what} in the browser` : 'Copies the link: it can’t open on a phone'}
          onPress={() => (unsafe && canOpen(link) ? setAsking(true) : void openLink(link))}
        />
      ) : null}
      <Action
        icon={ICONS.code}
        label="Copy JSON"
        hint="Copies the whole record"
        onPress={() => void copy(json, 'Report JSON')}
      />
      {link && unsafe ? (
        <ConfirmDialog
          visible={asking}
          onClose={() => setAsking(false)}
          title="Open this site?"
          message="It was reported as hacked or malicious. Opening it could harm your device or expose your IP address."
          confirmLabel="Open site"
          tone="danger"
          onConfirm={() => void openLink(link)}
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
