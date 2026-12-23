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
} from '@/components/report/report-parts';
import { Text } from '@/components/ui/text';
import { displayAddress, type GeneralReport, type ReportStatus } from '@/utils/report';
import type { ReportSource } from '@/utils/report-export';

const STATUS_DOT: Record<ReportStatus['tone'], string> = {
  good: 'bg-emerald-500',
  warn: 'bg-amber-500',
  bad: 'bg-rose-500',
};

/** A block of text under a small heading: the description and the web reference. */
function TextBlock({ title, text }: { title: string; text: string }) {
  return (
    <View className="gap-2">
      <Heading title={title} />
      <Text selectable className="text-[15px] leading-6 text-content">
        {text}
      </Text>
    </View>
  );
}

/**
 * A general report (leak, generic, market, exploit, APT, malware), as the web's `report_general`: the content-type pills, the
 * title and its address, the actions (Export, AI summary, Open, Share), the description and web reference, the details
 * (Published on, Network, Last checked on, Status), the code snippet, the Metadata tabs and the raw
 * record.
 */
export function GeneralReportView({ report, source }: { report: GeneralReport; source: ReportSource }) {
  const { url, facts } = report;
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
          {url ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Address: ${url}`}
              accessibilityHint="Copies the address"
              onPress={() => void copy(url, 'Address')}>
              <Text numberOfLines={1} ellipsizeMode="middle" className="text-[13px] text-content-muted">
                {displayAddress(url)}
              </Text>
            </Pressable>
          ) : (
            <Text className="text-[13px] text-content-muted">Address not available</Text>
          )}
        </View>
        <ReportActions
          source={source}
          title={report.title}
          link={url}
          what="page"
          unsafe={report.unsafe}
        />
      </View>

      {report.description ? (
        <TextBlock title="Description" text={report.description} />
      ) : report.description === null ? null : (
        <Text className="text-[15px] text-content-muted">No description available</Text>
      )}
      {report.webReference ? <TextBlock title="Web reference" text={report.webReference} /> : null}

      <View className="gap-3">
        <Heading title="Details" />
        <View className="overflow-hidden rounded-2xl border border-border bg-surface">
          {facts.map((fact, index) => (
            <FactRow
              key={fact.label}
              label={fact.label}
              value={fact.value}
              last={!report.status && index === facts.length - 1}
            />
          ))}
          {report.status ? (
            <View accessible accessibilityLabel={`Status: ${report.status.label}`} className="flex-row gap-4 px-4 py-3">
              <Text className="w-28 text-[13px] text-content-muted">Status</Text>
              <View className="flex-1 flex-row items-center gap-2">
                <View className={`size-2 rounded-full ${STATUS_DOT[report.status.tone]}`} />
                <Text className="text-[13px] capitalize text-content">{report.status.label}</Text>
              </View>
            </View>
          ) : null}
        </View>
      </View>

      {report.code ? <CodeBlock code={report.code} /> : null}
      <Metadata lists={report.lists} />
      <RawRecord json={report.json} />
    </View>
  );
}
