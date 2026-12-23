import { useEffect } from "react";
import { Pressable, ScrollView, View } from "react-native";
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";

import { ResultCardPlaceholder } from "@/components/search/result-card";
import { sectionCount } from "@/components/search/section-chips";
import { Icon } from "@/components/ui/icon";
import { Text } from "@/components/ui/text";
import { ICONS } from "@/constants/icons";
import { APPEAR_MS, EASE_OUT } from "@/constants/motion";
import {
  STEALER_FILTERS,
  type StealerFilter,
} from "@/constants/search-filters";
import type { SearchSection } from "@/hooks/use-consolidated-search";
import type { IocTab } from "@/services/search";

/**
 * The IOC tab open: the one picked, else Stealers unless it is empty and Threats isn't (the web
 * app's rule). Threats only when it has results.
 */
export function resolveIocTab(
  sections: SearchSection[],
  selected: IocTab | null,
): IocTab {
  const stealers = sections.find((section) => section.key === "stealer_model");
  const threats = sections.find((section) => section.key === "threat_model");
  if (selected === "threat_model")
    return threats ? "threat_model" : "stealer_model";
  if (selected === "stealer_model") return "stealer_model";
  return !stealers?.results.length && threats
    ? "threat_model"
    : "stealer_model";
}

/** The dataset switch's padding and the gap between its segments (`p-1`, `gap-1`). */
const PAD = 4;
const GAP = 4;

/**
 * The dataset switch: Stealers or Threats, as two equal segments on one track, each with its count
 * as a ledger figure. A different control from the mode tabs above it (which search) and the
 * refine row below it (which records), so the three levels never read as one another.
 */
function DatasetSwitch({
  options,
  value,
  onChange,
}: {
  options: { value: IocTab; label: string; count: string }[];
  value: IocTab;
  onChange: (value: IocTab) => void;
}) {
  // One raised segment slides between the two, rather than each lighting up on its own.
  const reduceMotion = useReducedMotion();
  const place = Math.max(options.findIndex((option) => option.value === value), 0);
  const slot = useSharedValue(place);
  const track = useSharedValue(0);
  useEffect(() => {
    slot.set(withTiming(place, { duration: reduceMotion ? 0 : APPEAR_MS, easing: EASE_OUT }));
  }, [place, reduceMotion, slot]);
  const thumb = useAnimatedStyle(() => {
    const width = Math.max((track.get() - PAD * 2 - GAP * (options.length - 1)) / options.length, 0);
    return { width, transform: [{ translateX: slot.get() * (width + GAP) }] };
  });

  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel="Result type"
      onLayout={(event) => track.set(event.nativeEvent.layout.width)}
      className="flex-row gap-1 rounded-xl bg-surface-muted p-1"
    >
      <Animated.View
        pointerEvents="none"
        className="rounded-lg border border-border bg-surface"
        style={[{ position: "absolute", left: PAD, top: PAD, bottom: PAD }, thumb]}
      />
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="tab"
            accessibilityLabel={`${option.label}, ${option.count} results`}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            className="h-10 flex-1 flex-row items-center justify-center gap-2 rounded-lg"
          >
            <Text
              className={`text-sm ${on ? "font-semibold text-content" : "font-medium text-content-muted"}`}
            >
              {option.label}
            </Text>
            <Text
              className={`text-[13px] ${on ? "text-sky-700 dark:text-sky-400" : "text-content-muted"}`}
            >
              {option.count}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const REFINE_OPTIONS = STEALER_FILTERS.filter(
  (option) => option.value !== "all",
);

/**
 * Narrows stealer records to those that have a field: small toggles after a quiet "With", one at a
 * time. Tapping the chosen one again shows every record, so there is no "All" to pick.
 */
function RefineRow({
  value,
  onChange,
}: {
  value: StealerFilter;
  onChange: (value: StealerFilter) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityLabel="Show only stealer records with"
      // Bleeds to the screen edges, so toggles scroll under the margin instead of being cut at it.
      className="-mx-5"
      contentContainerClassName="items-center gap-2 px-5"
    >
      <Text className="pr-1 text-[13px] text-content-muted">With</Text>
      {REFINE_OPTIONS.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="button"
            accessibilityLabel={`With ${option.label.toLowerCase()}`}
            accessibilityState={{ selected: on }}
            hitSlop={{ top: 6, bottom: 6 }}
            onPress={() => onChange(on ? "all" : option.value)}
            className={`h-8 flex-row items-center gap-1 rounded-lg border px-3 ${on ? "border-primary bg-surface" : "border-border active:bg-surface-muted"}`}
          >
            {on ? <Icon icon={ICONS.tick} size={14} tone="primary" /> : null}
            <Text
              className={`text-[13px] font-medium ${on ? "text-sky-700 dark:text-sky-400" : "text-content"}`}
            >
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const EMPTY_STEALERS: Record<StealerFilter, string> = {
  all: "No stealer records for this indicator.",
  password: "No stealer records with a password.",
  employer: "No stealer records with an employer.",
  subdomain: "No stealer records with a sub domain.",
  target: "No stealer records with a target.",
};

type IocHeaderProps = {
  sections: SearchSection[];
  active: IocTab;
  onSelect: (tab: IocTab) => void;
  /** The Stealers row, shown only when the query is one it can narrow. */
  stealerFilter: StealerFilter;
  showStealerFilter: boolean;
  onStealerFilter: (filter: StealerFilter) => void;
  /** The Stealers tab is being fetched again for a new row choice. */
  refining: boolean;
};

/**
 * Everything above IOC's cards, as the web app's IOC tab: a Stealers tab (leaked logins) and, when
 * the indicator turns up elsewhere, a Threats tab, each with its count; under Stealers, the row that
 * narrows logins to those with a password, employer, sub domain or target. The cards themselves are
 * rows of Home's list, so thousands of them never render at once.
 */
export function IocHeader({
  sections,
  active,
  onSelect,
  stealerFilter,
  showStealerFilter,
  onStealerFilter,
  refining,
}: IocHeaderProps) {
  const stealers = sections.find((section) => section.key === "stealer_model");
  const threats = sections.find((section) => section.key === "threat_model");
  const open = active === "threat_model" ? threats : stealers;

  return (
    <View className="gap-4">
      {threats ? (
        <DatasetSwitch
          value={active}
          onChange={onSelect}
          options={[
            {
              value: "stealer_model",
              label: "Stealers",
              count: stealers ? sectionCount(stealers) : "0",
            },
            {
              value: "threat_model",
              label: "Threats",
              count: sectionCount(threats),
            },
          ]}
        />
      ) : null}

      {active === "stealer_model" && showStealerFilter ? (
        <RefineRow
          value={stealerFilter}
          onChange={(filter) => {
            if (filter !== stealerFilter) onStealerFilter(filter);
          }}
        />
      ) : null}

      {active === "stealer_model" && refining ? (
        <View accessibilityLabel="Loading stealer records" className="gap-3">
          <ResultCardPlaceholder />
          <ResultCardPlaceholder />
        </View>
      ) : open && open.results.length > 0 ? (
        threats ? null : (
          <View className="flex-row items-baseline justify-between gap-3 px-1">
            <Text
              accessibilityRole="header"
              className="text-[15px] font-semibold text-content"
            >
              {open.heading}
            </Text>
            <Text className="text-xs text-content-muted">
              Result count {sectionCount(open)}
            </Text>
          </View>
        )
      ) : (
        <Text className="px-1 pt-2 text-sm leading-5 text-content-muted">
          {EMPTY_STEALERS[stealerFilter]}
        </Text>
      )}
    </View>
  );
}
