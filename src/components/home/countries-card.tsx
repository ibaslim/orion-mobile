import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';

import { Changes } from '@/components/home/change';
import { CountryMap, MAP_SHADES } from '@/components/home/country-map';
import { CountryReportsSheet, type OpenCountry } from '@/components/home/country-reports-sheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { useAccessUser } from '@/hooks/use-access';
import type { AppIcon } from '@/types/ui';
import type { CountryLayer, InsightMetric } from '@/types/insights';
import { searchAccess } from '@/utils/access';
import { rangeLabel } from '@/utils/calendar';
import { countryName } from '@/utils/countries';
import { formatShort, formatValue } from '@/utils/insights';

/** How long each category stays, as on the web. */
const ROTATE_MS = 8000;
/** After the arrows are used, time to read the category that was picked. */
const PICKED_MS = 30_000;
const TOP = 5;

function StepButton({ icon, label, onPress }: { icon: AppIcon; label: string; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={onPress}
      className="size-9 items-center justify-center rounded-full bg-surface-muted active:opacity-60">
      <Icon icon={icon} size={18} tone="muted" />
    </Pressable>
  );
}

function Legend({ max }: { max: number }) {
  const colors = useCSSVariable(MAP_SHADES);
  return (
    <View
      accessible
      accessibilityLabel={`Darker countries have more records, up to ${max}`}
      className="flex-row items-center gap-2">
      <Text className="text-[13px] text-content-muted">Fewer</Text>
      <View className="flex-1 flex-row gap-0.5">
        {MAP_SHADES.slice(1).map((shade, index) => (
          <View key={shade} className="h-1.5 flex-1 rounded-full" style={{ backgroundColor: String(colors[index + 1]) }} />
        ))}
      </View>
      <Text className="text-[13px] text-content-muted">{formatShort(max)}</Text>
    </View>
  );
}

type CountriesCardProps = {
  /** Every record that names a country, in any category. */
  total: InsightMetric | undefined;
  layers: readonly CountryLayer[];
  days: number | null;
};

/**
 * The web's heatmap in the Figma design: one category at a time, turning to the next by itself, more
 * slowly after the user picks one. Users the web lets open a country's reports can tap it on the map or in the list.
 */
export function CountriesCard({ total, layers, days }: CountriesCardProps) {
  const reduceMotion = useReducedMotion();
  const canOpen = searchAccess(useAccessUser(), 'deep').allowed;
  const [step, setStep] = useState(0);
  const [picked, setPicked] = useState(false);
  const [opened, setOpened] = useState<OpenCountry | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);

  const count = layers.length;
  const rotating = count > 1 && !reduceMotion && !sheetOpen;
  // Only while Home is on screen.
  useFocusEffect(
    useCallback(() => {
      if (!rotating) return;
      const timer = setTimeout(
        () => {
          setPicked(false);
          setStep(step + 1);
        },
        picked ? PICKED_MS : ROTATE_MS,
      );
      return () => clearTimeout(timer);
    }, [rotating, picked, step]),
  );

  const layer: CountryLayer | undefined = layers[step % Math.max(count, 1)];
  const top = layer?.countries.slice(0, TOP) ?? [];
  const max = top[0]?.count ?? 0;

  const move = (by: number) => {
    setPicked(true);
    setStep((current) => (current + by + count) % count);
  };
  const open = (code: string) => {
    if (!layer) return;
    setOpened({ category: layer.key, categoryLabel: layer.label, code, days });
    setSheetOpen(true);
  };

  return (
    <View className="rounded-2xl bg-surface p-4">
      {total ? (
        <View className="mb-4">
          <Text className="text-2xl font-bold text-content">{formatValue(total.value)}</Text>
          <View className="flex-row flex-wrap items-center justify-between gap-x-3">
            <Text className="text-[13px] text-content-muted">records with a country</Text>
            <Changes metric={total} />
          </View>
        </View>
      ) : null}

      {layer ? (
        <View className="mb-3 flex-row items-center gap-2">
          <View className="flex-1">
            <Text numberOfLines={1} className="text-[15px] font-semibold text-content">
              {layer.label}
            </Text>
            <Text numberOfLines={1} className="text-[13px] text-content-muted">
              {layer.range ? rangeLabel(layer.range) : 'Recent records'}
            </Text>
          </View>
          {count > 1 ? (
            <>
              <StepButton icon={ICONS.chevronLeft} label="Previous category" onPress={() => move(-1)} />
              <StepButton icon={ICONS.chevronRight} label="Next category" onPress={() => move(1)} />
            </>
          ) : null}
        </View>
      ) : null}

      <CountryMap
        layer={layer}
        label={layer ? `World map of ${layer.label} records` : 'World map'}
        onSelect={canOpen ? open : undefined}
      />

      {layer ? (
        <>
          <View className="mt-4">
            <Legend max={max} />
          </View>
          {/* Room for every row, so the page doesn't move when a category has fewer countries. */}
          <View className="mt-4 border-t border-border pt-2" style={{ minHeight: TOP * 36 + 9 }}>
            {top.map(({ code, count: records }) => (
              <Pressable
                key={code}
                accessibilityRole={canOpen ? 'button' : 'text'}
                accessibilityLabel={`${countryName(code)}, ${records} records`}
                accessibilityHint={canOpen ? 'Shows its reports' : undefined}
                disabled={!canOpen}
                onPress={() => open(code)}
                className="min-h-9 flex-row items-center gap-3 active:opacity-60">
                <Text numberOfLines={1} className="w-[108px] text-sm text-content">
                  {countryName(code)}
                </Text>
                <View className="h-1.5 flex-1 overflow-hidden rounded-full bg-page">
                  <View className="h-full rounded-full bg-primary" style={{ width: `${(records / max) * 100}%` }} />
                </View>
                <Text className="min-w-11 text-right text-sm font-semibold text-content">{formatShort(records)}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : (
        <Text className="mt-4 text-[13px] text-content-muted">
          {days ? `No countries in the last ${days} days` : 'No recent records name a country'}
        </Text>
      )}

      <CountryReportsSheet visible={sheetOpen} country={opened} onClose={() => setSheetOpen(false)} />
    </View>
  );
}
