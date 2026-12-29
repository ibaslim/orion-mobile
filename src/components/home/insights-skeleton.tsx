import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';

import { MAX_SCALE } from '@/components/home/change';
import { CountryMap } from '@/components/home/country-map';
import { CARD, COLUMN, COVERAGE, factColumn, Group, RECENT, TOTAL_FACTS } from '@/components/home/insights-layout';
import { Chevron } from '@/components/ui/chevron';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { INSIGHT_SECTIONS } from '@/constants/insights';

const SWEEP_MS = 1500;

type BarProps = {
  /** The text classes of the figure it stands for: the bar takes that text's line height. */
  text: string;
  width: number | `${number}%`;
  height?: number;
  maxScale?: number;
};

/** A grey bar where a figure will be, in a line exactly as tall as the figure's, at any system text size. */
function Bar({ text, width, height = 12, maxScale }: BarProps) {
  return (
    <View className="justify-center" style={{ width, maxWidth: '100%' }}>
      <Text maxFontSizeMultiplier={maxScale} className={text}>
        {' '}
      </Text>
      <View className="absolute left-0 right-0 rounded-md bg-skeleton" style={{ height }} />
    </View>
  );
}

/**
 * The light passing over a card: a band of the card's own colour, so it shows only where it crosses
 * something. One moving view per card, where a gradient in each bar would move some fifty.
 */
function Sweep({ progress }: { progress: SharedValue<number> }) {
  const surface = String(useCSSVariable('--color-surface'));
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: `${progress.get() * 200 - 100}%` }] }));
  return (
    <Animated.View
      pointerEvents="none"
      renderToHardwareTextureAndroid
      style={[{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 }, motion]}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="sweep" x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0.3" stopColor={surface} stopOpacity={0} />
            <Stop offset="0.5" stopColor={surface} stopOpacity={0.65} />
            <Stop offset="0.7" stopColor={surface} stopOpacity={0} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill="url(#sweep)" />
      </Svg>
    </Animated.View>
  );
}

function Card({ className, progress, children }: { className: string; progress: SharedValue<number> | null; children: ReactNode }) {
  return (
    <View className={`overflow-hidden ${className}`}>
      {children}
      {progress ? <Sweep progress={progress} /> : null}
    </View>
  );
}

/** Bar widths from the design, in the order of the rows they stand in. */
const FACT_WIDTHS = [50, 49, 37, 53];
const COUNTRY_WIDTHS = [86, 52, 60, 70, 98];
const SOURCE_WIDTHS = [68, 55, 46];
const RECENT_WIDTHS = [
  { value: 75, day: 74, week: 79 },
  { value: 73, day: 73, week: 86 },
];
const COVERAGE_WIDTHS = [65, 64, 59];

const SMALL = 'text-[13px]';

/**
 * Home while its figures load, from the Figma design: the real titles, labels and icons, with a bar for
 * each figure. It copies the cards in insights-panel.tsx and countries-card.tsx: change them together.
 */
export function InsightsSkeleton() {
  const reduceMotion = useReducedMotion();
  const sweep = useSharedValue(0);
  useEffect(() => {
    if (reduceMotion) return;
    sweep.set(withRepeat(withTiming(1, { duration: SWEEP_MS, easing: Easing.inOut(Easing.ease) }), -1));
  }, [sweep, reduceMotion]);
  const progress = reduceMotion ? null : sweep;

  return (
    <View accessible accessibilityLabel="Loading insights" accessibilityState={{ busy: true }}>
      <View importantForAccessibility="no-hide-descendants" className="gap-7">
        <Card className={CARD} progress={progress}>
          <Text className="text-sm text-content-muted">Total records</Text>
          <Bar text="text-4xl" width={153} height={28} />
          <View className="flex-row gap-x-4">
            <Bar text={SMALL} width={72} maxScale={MAX_SCALE} />
            <Bar text={SMALL} width={86} maxScale={MAX_SCALE} />
          </View>
          <View className="mt-5 flex-row gap-2 border-t border-border pt-4">
            {TOTAL_FACTS.map(({ key, label }, index) => (
              <View key={key} className={factColumn(key)}>
                <Bar text="text-base" width={FACT_WIDTHS[index]} />
                <Text numberOfLines={1} className="text-[13px] text-content-muted">
                  {label}
                </Text>
              </View>
            ))}
          </View>
        </Card>

        <Group title="Countries">
          <Card className={CARD} progress={progress}>
            <View className="mb-4">
              <Bar text="text-2xl" width={83} height={20} />
              <View className="flex-row flex-wrap items-center justify-between gap-x-3">
                <Text className="text-[13px] text-content-muted">records with a country</Text>
                <View className="flex-row gap-x-2.5">
                  <Bar text={SMALL} width={76} maxScale={MAX_SCALE} />
                  <Bar text={SMALL} width={85} maxScale={MAX_SCALE} />
                </View>
              </View>
            </View>
            {/* The category and its arrows: not in the design's skeleton, but the map would jump down without them. */}
            <View className="mb-3 flex-row items-center gap-2">
              <View className="flex-1">
                <Bar text="text-[15px]" width={96} />
                <Bar text={SMALL} width={128} />
              </View>
              <View className="size-9 rounded-full bg-skeleton" />
              <View className="size-9 rounded-full bg-skeleton" />
            </View>
            <CountryMap layer={undefined} label="World map" />
            <View className="mt-4">
              <Bar text={SMALL} width="100%" height={8} />
            </View>
            <View className="mt-4 border-t border-border pt-2">
              {COUNTRY_WIDTHS.map((width) => (
                <View key={width} className="min-h-9 flex-row items-center gap-3">
                  <View className="w-[108px]">
                    <Bar text="text-sm" width={width} />
                  </View>
                  <View className="h-1.5 flex-1 rounded-full bg-skeleton" />
                  <Bar text="text-sm" width={44} />
                </View>
              ))}
            </View>
          </Card>
        </Group>

        <Group title="Sources">
          <Card className="rounded-2xl bg-surface px-4" progress={progress}>
            {INSIGHT_SECTIONS.map(({ group, title }, index) => (
              <View key={group} className={index === 0 ? '' : 'border-t border-border'}>
                <View className="min-h-[53px] flex-row items-center gap-2">
                  <Text className="flex-1 text-base text-content">{title}</Text>
                  <Bar text="text-base" width={SOURCE_WIDTHS[index]} />
                  <View className="opacity-35">
                    <Chevron open={false} />
                  </View>
                </View>
              </View>
            ))}
          </Card>
        </Group>

        <Group title="Recently updated">
          <View className="flex-row gap-3">
            {RECENT.map(({ key, label }, index) => (
              <Card key={key} className={`flex-1 gap-1 ${CARD}`} progress={progress}>
                <Text className="text-[13px] text-content-muted">{label}</Text>
                <Bar text="text-2xl" width={RECENT_WIDTHS[index].value} height={20} />
                <View className="gap-0.5">
                  <Bar text={SMALL} width={RECENT_WIDTHS[index].day} maxScale={MAX_SCALE} />
                  <Bar text={SMALL} width={RECENT_WIDTHS[index].week} maxScale={MAX_SCALE} />
                </View>
              </Card>
            ))}
          </View>
        </Group>

        <Group title="Coverage">
          <Card className="rounded-2xl bg-surface px-4 pb-1.5 pt-3" progress={progress}>
            <View className="flex-row justify-end pb-1.5">
              {['Day', 'Week'].map((label) => (
                <Text key={label} maxFontSizeMultiplier={MAX_SCALE} className={`text-[13px] text-content-muted ${COLUMN}`}>
                  {label}
                </Text>
              ))}
            </View>
            {COVERAGE.map(({ key, label, icon }, index) => (
              <View key={key} className="min-h-[61px] flex-row items-center border-t border-border py-2">
                <Icon icon={icon} size={20} tone="muted" />
                <View className="ml-3 flex-1">
                  <Text className="text-sm text-content-muted">{label}</Text>
                  <Bar text="text-base" width={COVERAGE_WIDTHS[index]} />
                </View>
                {['day', 'week'].map((column) => (
                  <View key={column} className="w-[62px] items-end">
                    <Bar text={SMALL} width={44} maxScale={MAX_SCALE} />
                  </View>
                ))}
              </View>
            ))}
          </Card>
        </Group>
      </View>
    </View>
  );
}
