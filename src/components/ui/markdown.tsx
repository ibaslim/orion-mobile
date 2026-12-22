import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { parseMarkdown, type Block, type ListItem, type Span } from '@/utils/markdown';

export type MarkdownProps = {
  source: string;
  /** A link was tapped. The address comes from the text, so check it before opening it. */
  onLink: (url: string) => void;
  /** Shows a copy button on code blocks. */
  onCopyCode?: (code: string) => void;
};

type Handlers = Omit<MarkdownProps, 'source'>;

/** Blocks drawn at a time: a whole write-up at once would slow the screen down. */
const BLOCKS = 40;
/** A code block or table longer than this opens on request. */
const CODE_LINES = 60;
const TABLE_ROWS = 30;

const HEADINGS = ['text-lg leading-6', 'text-base leading-6', 'text-[15px] leading-6'] as const;

/** Table columns are as wide as their longest cell, within limits: there is no layout to measure them by. */
const columnWidth = (longest: number) => Math.min(Math.max(longest * 7 + 24, 72), 220);

function spanClassName({ bold, italic, strike, code, href }: Span): string {
  return [
    bold ? 'font-semibold' : '',
    italic ? 'italic' : '',
    href ? 'text-sky-700 dark:text-sky-400' : '',
    strike ? 'line-through' : '',
    code ? 'bg-surface-muted font-mono text-[13px]' : '',
  ]
    .filter(Boolean)
    .join(' ');
}

function Spans({ spans, className, onLink }: { spans: Span[]; className: string } & Pick<Handlers, 'onLink'>) {
  return (
    // Selecting and tapping get in each other's way on Android, so text with links only taps.
    <Text selectable={!spans.some((span) => span.href)} className={className}>
      {spans.map((span, index) => {
        const { href } = span;
        return (
          <Text
            key={index}
            className={spanClassName(span)}
            {...(href ? { accessibilityRole: 'link' as const, onPress: () => onLink(href) } : {})}>
            {span.text}
          </Text>
        );
      })}
    </Text>
  );
}

function MoreButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="h-10 items-center justify-center rounded-xl border border-border bg-surface active:opacity-60">
      <Text className="text-[13px] font-medium text-content">{label}</Text>
    </Pressable>
  );
}

function Code({ block, onCopyCode }: { block: Extract<Block, { kind: 'code' }> } & Pick<Handlers, 'onCopyCode'>) {
  const [whole, setWhole] = useState(false);
  const lines = block.code.split('\n');
  const left = whole ? 0 : Math.max(lines.length - CODE_LINES, 0);
  return (
    <View className="gap-2">
      <View className="overflow-hidden rounded-xl bg-surface-muted">
        {block.language || onCopyCode ? (
          <View className="flex-row items-center justify-between px-3.5 pt-2.5">
            <Text className="text-xs text-content-muted">{block.language ?? 'Code'}</Text>
            {onCopyCode ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Copy code"
                hitSlop={14}
                onPress={() => onCopyCode(block.code)}
                className="active:opacity-60">
                <Icon icon={ICONS.copy} size={15} tone="muted" />
              </Pressable>
            ) : null}
          </View>
        ) : null}
        <ScrollView horizontal contentContainerClassName="px-3.5 py-2.5">
          <Text selectable className="font-mono text-xs leading-5 text-content">
            {left ? lines.slice(0, CODE_LINES).join('\n') : block.code}
          </Text>
        </ScrollView>
      </View>
      {left ? (
        <MoreButton label={`Show ${left} more ${left === 1 ? 'line' : 'lines'}`} onPress={() => setWhole(true)} />
      ) : null}
    </View>
  );
}

function Table({ block, onLink }: { block: Extract<Block, { kind: 'table' }> } & Pick<Handlers, 'onLink'>) {
  const [whole, setWhole] = useState(false);
  const left = whole ? 0 : Math.max(block.rows.length - TABLE_ROWS, 0);
  const rows = left ? block.rows.slice(0, TABLE_ROWS) : block.rows;
  const lengthOf = (cell: Span[] | undefined) => (cell ?? []).reduce((sum, span) => sum + span.text.length, 0);
  const widths = block.header.map((cell, column) =>
    columnWidth(rows.reduce((longest, row) => Math.max(longest, lengthOf(row[column])), lengthOf(cell))),
  );
  return (
    <View className="gap-2">
      <ScrollView horizontal>
        <View className="overflow-hidden rounded-xl border border-border">
          {[block.header, ...rows].map((row, index) => (
            <View
              key={index}
              className={`flex-row ${index === 0 ? 'bg-surface-muted' : 'border-t border-border'}`}>
              {widths.map((width, column) => (
                <View key={column} style={{ width }} className="px-3 py-2">
                  <Spans
                    spans={row[column] ?? []}
                    onLink={onLink}
                    className={`text-[13px] leading-5 text-content ${index === 0 ? 'font-medium' : ''}`}
                  />
                </View>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
      {left ? (
        <MoreButton label={`Show ${left} more ${left === 1 ? 'row' : 'rows'}`} onPress={() => setWhole(true)} />
      ) : null}
    </View>
  );
}

function Item({ item, ...handlers }: { item: ListItem } & Handlers) {
  const { marker, checked } = item;
  return (
    <View className="flex-row gap-2">
      <Text
        accessibilityLabel={checked === undefined ? undefined : checked ? 'Done' : 'Not done'}
        className="min-w-4 text-sm leading-6 text-content-muted">
        {checked === undefined ? marker : checked ? '☑' : '☐'}
      </Text>
      <View className="flex-1 gap-2">
        <Blocks blocks={item.blocks} {...handlers} />
      </View>
    </View>
  );
}

function Blocks({ blocks, ...handlers }: { blocks: Block[] } & Handlers) {
  return blocks.map((block, index) => {
    switch (block.kind) {
      case 'heading':
        return (
          <View key={index} accessibilityRole="header" className={index > 0 ? 'pt-2' : ''}>
            <Spans
              spans={block.spans}
              onLink={handlers.onLink}
              className={`font-semibold text-content ${HEADINGS[Math.min(block.level, HEADINGS.length) - 1]}`}
            />
          </View>
        );
      case 'code':
        return <Code key={index} block={block} onCopyCode={handlers.onCopyCode} />;
      case 'quote':
        return (
          <View key={index} className="gap-2 border-l-2 border-border pl-3">
            <Blocks blocks={block.blocks} {...handlers} />
          </View>
        );
      case 'list':
        return (
          <View key={index} className="gap-1.5">
            {block.items.map((item, at) => (
              <Item key={at} item={item} {...handlers} />
            ))}
          </View>
        );
      case 'table':
        return <Table key={index} block={block} onLink={handlers.onLink} />;
      case 'rule':
        return <View key={index} className="h-px bg-border" />;
      default:
        return (
          <Spans key={index} spans={block.spans} onLink={handlers.onLink} className="text-sm leading-6 text-content" />
        );
    }
  });
}

/**
 * Markdown drawn with the app's own text styles (parsed by `utils/markdown.ts`, no package). Only for
 * text expected to be markdown: in posts, logs and leaked data a "#" or "*" must show as it was found.
 */
export function Markdown({ source, ...handlers }: MarkdownProps) {
  const [shown, setShown] = useState(BLOCKS);
  const blocks = parseMarkdown(source);
  return (
    <View className="gap-3">
      <Blocks blocks={blocks.slice(0, shown)} {...handlers} />
      {blocks.length > shown ? <MoreButton label="Show more" onPress={() => setShown((count) => count + BLOCKS)} /> : null}
    </View>
  );
}
