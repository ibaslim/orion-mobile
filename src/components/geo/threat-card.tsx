import { router } from 'expo-router';
import { FlatList, Pressable, View } from 'react-native';

import { MapCard, MapCardFrame } from '@/components/geo/map-card';
import { ThreatMark } from '@/components/geo/threat-mark';
import { Text } from '@/components/ui/text';
import { hasReport } from '@/services/report';
import { formatDate, SECTION_REPORT_TYPES } from '@/utils/search-results';
import { onlyCategory, threatLabel, type ThreatLink, type ThreatPlace, type ThreatRecord } from '@/utils/threat-intel';

function RecordRow({ record }: { record: ThreatRecord }) {
  const { category, title, summary, date, hash, actors } = record;
  const type = SECTION_REPORT_TYPES[category];
  const open = hash && hasReport(type) ? () => router.push({ pathname: '/report/[type]/[id]', params: { type, id: hash } }) : undefined;
  return (
    <Pressable
      accessibilityRole={open ? 'button' : undefined}
      accessibilityHint={open ? 'Opens the report' : undefined}
      disabled={!open}
      onPress={open}
      className="gap-1 py-2.5 active:opacity-60">
      <View className="flex-row items-center gap-2">
        <ThreatMark category={category} />
        <Text numberOfLines={1} className="flex-1 text-[13px] text-content-muted">
          {actors.length ? `${threatLabel(category)} from ${actors.join(', ')}` : threatLabel(category)}
        </Text>
        {date ? <Text className="text-[13px] text-content-muted">{formatDate(date)}</Text> : null}
      </View>
      <Text numberOfLines={2} className="text-[15px] font-medium text-content">
        {title}
      </Text>
      {summary && summary !== title ? (
        <Text numberOfLines={2} className="text-[13px] text-content-muted">
          {summary}
        </Text>
      ) : null}
    </Pressable>
  );
}

const Line = () => <View className="h-px bg-border" />;

/** Everything found at the tapped place. A record opens its report, and coming back finds the card as it was. */
export function ThreatCard({ place, onClose }: { place: ThreatPlace; onClose: () => void }) {
  const { name, records } = place;
  return (
    <MapCardFrame
      title={name}
      subtitle={records.length === 1 ? '1 record' : `${records.length.toLocaleString('en-US')} records`}
      dot={<ThreatMark category={onlyCategory(place)} />}
      onClose={onClose}>
      <FlatList
        data={records}
        keyExtractor={({ id }) => id}
        renderItem={({ item }) => <RecordRow record={item} />}
        ItemSeparatorComponent={Line}
        initialNumToRender={5}
        className="mt-2 max-h-60 grow-0 border-t border-border"
      />
    </MapCardFrame>
  );
}

/** The tapped line: a group and two of the places it has leaked from. */
export function ThreatLinkCard({ link, onClose }: { link: ThreatLink; onClose: () => void }) {
  return (
    <MapCard
      title={link.actor}
      subtitle="Leaks in both places"
      dot={<ThreatMark category="leak_model" />}
      facts={[
        { label: 'Between', value: link.from.name },
        { label: 'And', value: link.to.name },
      ]}
      onClose={onClose}
    />
  );
}
