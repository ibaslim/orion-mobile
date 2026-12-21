import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { Linking, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { LegalBlock, LegalDocument as LegalDocumentData, LegalText } from '@/content/legal';
import { toast } from '@/services/toast';
import type { AppIcon } from '@/types/ui';

const LINK = 'font-medium text-sky-700 dark:text-sky-400';
const BODY = 'text-[15px] leading-6 text-content';
/**
 * Paragraphs are justified, with hyphenation on Android so the narrow column doesn't open wide gaps
 * between words. Short lines (contact rows, headings) stay left-aligned.
 */
const PROSE = { style: { textAlign: 'justify' }, android_hyphenationFrequency: 'full' } as const;

/** App routes start with "/"; everything else (https:, mailto:) opens outside the app. */
async function follow(href: string) {
  if (href.startsWith('/')) {
    router.push(href as Href);
    return;
  }
  try {
    await Linking.openURL(href);
  } catch {
    toast.failure('Couldn’t open the link');
  }
}

/** Text with inline links. `lead` starts it in bold on the same line, e.g. "Verify before acting." */
function RichText({ text, lead, className = BODY }: { text: LegalText; lead?: string; className?: string }) {
  const parts = typeof text === 'string' ? [text] : text;
  return (
    <Text {...PROSE} className={className}>
      {lead ? <Text className="font-semibold">{`${lead} `}</Text> : null}
      {parts.map((part, i) =>
        typeof part === 'string' ? (
          part
        ) : (
          <Text key={i} accessibilityRole="link" onPress={() => void follow(part.href)} className={LINK}>
            {part.text}
          </Text>
        ),
      )}
    </Text>
  );
}

function Bullet({ children }: { children: ReactNode }) {
  return (
    <View className="flex-row gap-3">
      {/* Centred on the first line: 24 line height, 6 dot. */}
      <View className="pt-[9px]">
        <View className="size-1.5 rounded-full bg-content-muted" />
      </View>
      <View className="flex-1">{children}</View>
    </View>
  );
}

/** One line of a contact card: an icon centred on the first line of its text. */
function ContactRow({ icon, children }: { icon: AppIcon; children: ReactNode }) {
  return (
    <View className="flex-row gap-3">
      <View className="pt-[3px]">
        <Icon icon={icon} size={18} tone="muted" />
      </View>
      <View className="flex-1">{children}</View>
    </View>
  );
}

function Block({ block }: { block: LegalBlock }) {
  switch (block.kind) {
    case 'paragraph':
      return <RichText text={block.text} />;
    case 'list':
      return (
        <View className="gap-2">
          {block.items.map((item, i) => (
            <Bullet key={i}>
              {typeof item === 'string' ? <RichText text={item} /> : <RichText lead={item.lead} text={item.text} />}
            </Bullet>
          ))}
        </View>
      );
    case 'entries':
      return (
        <View className="gap-4">
          {block.items.map((item) => (
            <View key={item.term} className="gap-1">
              <Text className="text-[15px] font-semibold text-content">{item.term}</Text>
              <Text {...PROSE} className={BODY}>{item.text}</Text>
            </View>
          ))}
        </View>
      );
    case 'note':
      return (
        <View className="rounded-xl border border-border bg-surface px-4 py-3">
          <RichText lead={block.lead} text={block.text} />
        </View>
      );
    case 'contact':
      return (
        <View className="gap-3 rounded-xl border border-border bg-surface px-4 py-3">
          <ContactRow icon={ICONS.mail}>
            <Text
              accessibilityRole="link"
              onPress={() => void follow(`mailto:${block.email}`)}
              className={`text-[15px] leading-6 ${LINK}`}>
              {block.email}
            </Text>
          </ContactRow>
          <ContactRow icon={ICONS.company}>
            <Text className={BODY}>{block.company}</Text>
          </ContactRow>
          <ContactRow icon={ICONS.location}>
            <Text className={BODY}>{block.location}</Text>
          </ContactRow>
        </View>
      );
  }
}

/**
 * A legal document laid out for reading on a phone: what it covers and when it changed, the
 * website's "at a glance" summary, then each numbered section. Links to the other document stay in
 * the app; web links and email addresses open outside it.
 */
export function LegalDocument({ document }: { document: LegalDocumentData }) {
  const site = document.url.replace(/^https:\/\/(www\.)?/, '');

  return (
    <View className="gap-8">
      <View className="gap-2">
        <Text className="text-[15px] leading-6 text-content-muted">{document.description}</Text>
        <Text className="text-sm text-content-muted">Updated {document.updated}</Text>
      </View>

      <View className="gap-3 rounded-2xl border border-border bg-surface p-5">
        <Text accessibilityRole="header" className="text-base font-semibold text-content">
          At a glance
        </Text>
        {document.glance.map((line) => (
          <View key={line} className="flex-row gap-3">
            <View className="pt-0.5">
              <Icon icon={ICONS.check} size={18} tone="muted" />
            </View>
            <Text {...PROSE} className={`flex-1 ${BODY}`}>{line}</Text>
          </View>
        ))}
      </View>

      {document.sections.map((section) => (
        <View key={section.number} className="gap-3">
          <View className="flex-row items-baseline gap-3">
            <Text className="font-mono text-sm text-content-muted">{section.number}</Text>
            <Text accessibilityRole="header" className="flex-1 text-lg font-semibold text-content">
              {section.title}
            </Text>
          </View>
          {section.blocks.map((block, i) => (
            <Block key={i} block={block} />
          ))}
        </View>
      ))}

      <Text className="text-sm text-content-muted">
        Also published at{' '}
        <Text accessibilityRole="link" onPress={() => void follow(document.url)} className={LINK}>
          {site}
        </Text>
      </Text>
    </View>
  );
}
