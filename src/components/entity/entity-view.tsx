import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { factColour } from '@/components/entity/entity-card';
import { canOpen, copy, openLink, shortUrl } from '@/components/report/report-parts';
import { Chevron } from '@/components/ui/chevron';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Fold } from '@/components/ui/fold';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import type { Entity, EntityList } from '@/utils/entity';

const LINK = 'text-sky-700 dark:text-sky-400';
/** Longer summaries start folded to three lines. */
const SUMMARY_PREVIEW = 140;

function Card({ children }: { children: ReactNode }) {
  return <View className="overflow-hidden rounded-2xl bg-surface px-4">{children}</View>;
}

function Title({ children }: { children: string }) {
  return (
    <Text accessibilityRole="header" className="px-1 pt-3 text-base font-semibold text-content">
      {children}
    </Text>
  );
}

/** One of the lists under "About this …": its count, and its values once opened. */
function ListSection({ list, first }: { list: EntityList; first: boolean }) {
  const [open, setOpen] = useState(first);
  return (
    <View className={first ? '' : 'border-t border-border'}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${list.title}, ${list.items.length}`}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        className="min-h-12 flex-row items-center gap-3 active:opacity-60">
        <Text className="flex-1 text-[15px] font-semibold text-content">{list.title}</Text>
        <Text className="text-sm text-content-muted">{list.items.length}</Text>
        <Chevron open={open} />
      </Pressable>
      <Fold open={open}>
        <View className="pb-2">
          {list.items.map(({ label, value }, index) => (
            <Pressable
              key={index}
              accessibilityRole="button"
              accessibilityLabel={label ? `${label}: ${value}` : value}
              accessibilityHint="Copies the value"
              onPress={() => void copy(value, label ?? 'Value')}
              className="min-h-11 flex-row items-center gap-3 py-2 active:opacity-60">
              <View className="flex-1">
                {label ? <Text className="text-xs text-content-muted">{label}</Text> : null}
                <Text className="text-sm leading-5 text-content-muted">{value}</Text>
              </View>
              <Icon icon={ICONS.copy} size={18} tone="muted" />
            </Pressable>
          ))}
        </View>
      </Fold>
    </View>
  );
}

function Summary({ text }: { text: string }) {
  const [full, setFull] = useState(false);
  const long = text.length > SUMMARY_PREVIEW || text.split('\n').length > 3;
  return (
    <Card>
      <View className="gap-2 py-3.5">
        <Text selectable numberOfLines={long && !full ? 3 : undefined} className="text-sm leading-5 text-content-muted">
          {text}
        </Text>
        {long ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={10}
            onPress={() => setFull((value) => !value)}
            className="self-start active:opacity-60">
            <Text className={`text-sm font-semibold ${LINK}`}>{full ? 'Show less' : 'Show full text'}</Text>
          </Pressable>
        ) : null}
      </View>
    </Card>
  );
}

type EntityViewProps = {
  entity: Entity;
  /** What the lookup calls it: "entity", "listing". */
  noun: string;
  /** Opening its link asks first, with this. */
  linkWarning?: string;
};

/** An Entity Lookup record in full, from the Figma design. Parts the record has no data for are left out. */
export function EntityView({ entity, noun, linkWarning }: EntityViewProps) {
  const [asking, setAsking] = useState(false);
  const { name, kind, description, link, facts, topics, lists, summary } = entity;
  return (
    <View className="gap-2.5">
      <Card>
        <View className="gap-1 py-4">
          {kind ? (
            <View className="flex-row items-center gap-2">
              {entity.flagged ? <View className="size-[7px] rounded-full bg-danger" /> : null}
              <Text className="flex-1 text-[13px] text-content-muted">{kind}</Text>
            </View>
          ) : null}
          <Text accessibilityRole="header" selectable className="text-[22px] font-bold leading-7 text-content">
            {name}
          </Text>
          {description ? <Text className="text-sm leading-5 text-content-muted">{description}</Text> : null}
        </View>
        {link ? (
          <Pressable
            accessibilityRole="link"
            accessibilityLabel={`Source: ${shortUrl(link)}`}
            onPress={() => (linkWarning && canOpen(link) ? setAsking(true) : void openLink(link))}
            className="min-h-13 flex-row items-center gap-3 border-t border-border py-3 active:opacity-60">
            <Text numberOfLines={1} ellipsizeMode="middle" className={`flex-1 text-sm ${LINK}`}>
              {shortUrl(link)}
            </Text>
            <Icon icon={ICONS.openExternal} size={18} tone="primary" />
          </Pressable>
        ) : null}
      </Card>

      {facts.length || topics.length ? (
        <Card>
          {facts.map(({ label, value, tone }, index) => (
            <View
              key={label}
              className={`min-h-12 flex-row items-center gap-4 py-3 ${index ? 'border-t border-border' : ''}`}>
              <Text className="text-sm text-content-muted">{label}</Text>
              <Text selectable className={`flex-1 text-right text-sm font-semibold ${factColour(tone)}`}>
                {value}
              </Text>
            </View>
          ))}
          {topics.length ? (
            <View
              className={`min-h-12 flex-row items-center gap-4 py-2.5 ${facts.length ? 'border-t border-border' : ''}`}>
              <Text className="text-sm text-content-muted">Topics</Text>
              <View className="flex-1 flex-row flex-wrap justify-end gap-1.5">
                {topics.map((topic) => (
                  <View key={topic} className="rounded-lg bg-page px-2.5 py-1">
                    <Text className="text-[13px] font-medium text-content">{topic}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}
        </Card>
      ) : null}

      {lists.length ? (
        <>
          <Title>{`About this ${noun}`}</Title>
          <Card>
            {lists.map((list, index) => (
              <ListSection key={list.title} list={list} first={index === 0} />
            ))}
          </Card>
        </>
      ) : null}

      {summary ? (
        <>
          <Title>Summary</Title>
          <Summary text={summary} />
        </>
      ) : null}

      {link && linkWarning ? (
        <ConfirmDialog
          visible={asking}
          onClose={() => setAsking(false)}
          title="Open this site?"
          message={linkWarning}
          confirmLabel="Open site"
          tone="danger"
          onConfirm={() => void openLink(link)}
        />
      ) : null}
    </View>
  );
}
