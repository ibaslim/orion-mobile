import { Pressable, View } from 'react-native';

import {
  CodeBlock,
  copy,
  FactRow,
  Heading,
  Metadata,
  Pill,
  RawRecord,
  ReportActions,
  shortUrl,
} from '@/components/report/report-parts';
import { Text } from '@/components/ui/text';
import type { ChatReport } from '@/utils/report';
import type { ReportSource } from '@/utils/report-export';

/**
 * A social or chat report, as the web's: the channel and its pills, the actions (Export, AI summary, Open, Share), the
 * post (paragraphs, or mono when it is code), the labelled facts, the Metadata lists and the raw
 * record.
 */
export function ChatReportView({ report, source }: { report: ChatReport; source: ReportSource }) {
  const { link } = report;

  const facts = [...(link ? [{ label: 'Post link', value: link }] : []), ...report.facts];

  return (
    <View className="gap-8">
      <View className="gap-4">
        {report.tags.length ? (
          <View className="flex-row flex-wrap gap-1.5">
            {report.tags.map((tag) => (
              <Pill key={tag} label={tag} />
            ))}
          </View>
        ) : null}
        <View className="gap-1">
          <Text selectable className="text-2xl font-semibold leading-8 text-content">
            {report.title}
          </Text>
          {report.channelUrl ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Channel link: ${report.channelUrl}`}
              accessibilityHint="Copies the link"
              onPress={() => void copy(report.channelUrl!, 'Channel link')}>
              <Text numberOfLines={1} ellipsizeMode="middle" className="text-[13px] text-content-muted">
                {shortUrl(report.channelUrl)}
              </Text>
            </Pressable>
          ) : null}
        </View>
        <ReportActions source={source} title={report.title} link={link} what="post" />
      </View>

      {report.code ? (
        <CodeBlock code={report.code} />
      ) : report.sections.length ? (
        <View className="gap-4">
          {report.sections.map((section, index) => (
            <Text key={index} selectable className="text-[15px] leading-6 text-content">
              {section}
            </Text>
          ))}
        </View>
      ) : (
        <Text className="text-[15px] text-content-muted">No content available</Text>
      )}

      {facts.length ? (
        <View className="gap-3">
          <Heading title="Details" />
          <View className="overflow-hidden rounded-2xl border border-border bg-surface">
            {facts.map((fact, index) => (
              <FactRow
                key={fact.label}
                label={fact.label}
                value={fact.value}
                link={fact.label === 'Post link'}
                last={index === facts.length - 1}
              />
            ))}
          </View>
        </View>
      ) : null}

      <Metadata lists={report.lists} />
      <RawRecord json={report.json} />
    </View>
  );
}
