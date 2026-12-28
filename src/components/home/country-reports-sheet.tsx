import { useEffect, useRef, useState } from 'react';
import { FlatList, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Pulse } from '@/components/ui/pulse';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { getErrorMessage } from '@/services/api';
import { getCountryReports } from '@/services/insights';
import type { CountryReport } from '@/types/insights';
import { countryName } from '@/utils/countries';

export type OpenCountry = { category: string; categoryLabel: string; code: string; days: number | null };

/** Domains listed before "+ n more": some records name hundreds. */
const MAX_DOMAINS = 6;

function ReportCard({ report }: { report: CountryReport }) {
  const facts = [
    { label: 'Company', value: report.company },
    { label: 'Team', value: report.team },
    { label: 'Network', value: report.network },
  ].filter(({ value }) => value);
  const more = report.domains.length - MAX_DOMAINS;
  return (
    <View className="gap-2 rounded-2xl border border-border p-4">
      <Text numberOfLines={3} className="text-[15px] font-semibold text-content">
        {report.title}
      </Text>
      {facts.map(({ label, value }) => (
        <View key={label} className="flex-row gap-3">
          <Text className="w-20 text-[13px] text-content-muted">{label}</Text>
          <Text numberOfLines={2} className="flex-1 text-[13px] text-content">
            {value}
          </Text>
        </View>
      ))}
      {report.domains.length > 0 ? (
        <View className="flex-row gap-3">
          <Text className="w-20 text-[13px] text-content-muted">Domains</Text>
          <Text className="flex-1 text-[13px] text-content">
            {report.domains.slice(0, MAX_DOMAINS).join(', ')}
            {more > 0 ? ` + ${more} more` : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

function Loading() {
  return (
    <Pulse accessible accessibilityLabel="Loading reports" className="gap-3">
      {[0, 1, 2].map((row) => (
        <View key={row} className="h-28 rounded-2xl bg-surface-muted" />
      ))}
    </Pulse>
  );
}

/** One country's reports, page by page. Mounted anew for each country, so nothing of the last one shows. */
function Reports({ country }: { country: OpenCountry }) {
  const [reports, setReports] = useState<CountryReport[]>([]);
  const [hasMore, setHasMore] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const busy = useRef(false);
  const { category, code, days } = country;

  useEffect(() => {
    const controller = new AbortController();
    busy.current = true;
    getCountryReports({ category, country: code, days }, page, { signal: controller.signal })
      .then((next) => {
        if (controller.signal.aborted) return;
        setReports((current) => {
          const known = new Set(current.map(({ id }) => id));
          return [...current, ...next.reports.filter(({ id }) => !known.has(id))];
        });
        setHasMore(next.hasMore && next.reports.length > 0);
        busy.current = false;
      })
      .catch((reason: unknown) => {
        // `busy` stays on: a failed page waits for "Try again".
        if (!controller.signal.aborted) setError(getErrorMessage(reason));
      });
    return () => controller.abort();
  }, [category, code, days, page, attempt]);

  const footer = () => {
    if (error) {
      return (
        <View className="gap-3">
          <Text className="text-sm text-content-muted">{error}</Text>
          <Button
            label="Try again"
            variant="secondary"
            onPress={() => {
              setError('');
              setAttempt((current) => current + 1);
            }}
          />
        </View>
      );
    }
    if (hasMore) return <Loading />;
    return reports.length === 0 ? <Text className="text-sm text-content-muted">No reports found</Text> : null;
  };

  return (
    <FlatList
      data={reports}
      keyExtractor={(report) => report.id}
      renderItem={({ item }) => <ReportCard report={item} />}
      ItemSeparatorComponent={Gap}
      ListFooterComponent={<View className={reports.length > 0 ? 'pt-3' : ''}>{footer()}</View>}
      onEndReached={() => {
        if (busy.current || !hasMore || reports.length === 0) return;
        busy.current = true;
        setPage((current) => current + 1);
      }}
      contentContainerClassName="px-6 pb-4 pt-1"
      className="flex-1"
    />
  );
}

function Gap() {
  return <View className="h-3" />;
}

type CountryReportsSheetProps = { visible: boolean; country: OpenCountry | null; onClose: () => void };

/** The web's Reports popup: the records behind a country on Home's map. */
export function CountryReportsSheet({ visible, country, onClose }: CountryReportsSheetProps) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      size="tall"
      title={country ? `${countryName(country.code)} · ${country.categoryLabel}` : undefined}>
      {country ? <Reports key={`${country.category}|${country.code}`} country={country} /> : null}
    </Sheet>
  );
}
