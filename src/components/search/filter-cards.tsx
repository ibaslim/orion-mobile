import { useRef, type ReactNode } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Chevron } from '@/components/ui/chevron';
import { DateRangePicker, type DateRangePickerProps } from '@/components/ui/date-range-picker';
import { FieldError } from '@/components/ui/field';
import { Fold } from '@/components/ui/fold';
import { Icon } from '@/components/ui/icon';
import { useReveal } from '@/components/ui/side-sheet';
import { Text } from '@/components/ui/text';
import { Toggle } from '@/components/ui/toggle';
import { ICONS } from '@/constants/icons';
import { setFilterGroupOpen, useFilterGroupOpen } from '@/lib/filter-groups';
import { rangeLabel } from '@/utils/calendar';

/** The cards of the filters' side sheet, from the Figma design. Each is a direct child of `SideSheet`: they scroll by their place in it. */

type Option<V extends string> = { value: V; label: string };

/** The design's: the first row starts this far down. */
const HEADER_HEIGHT = 44;
/** Under a list's last row. */
const LIST_END = 4;

/**
 * A group of filters under its name, which folds it away as the side menu's sections do. Folded, the name is
 * followed by what is chosen, so a filter in use is never out of sight.
 */
export function FilterCard({
  title,
  summary,
  startsOpen = true,
  growing = false,
  action,
  padded = false,
  children,
}: {
  title: string;
  /** What is chosen, shown while the group is folded. */
  summary?: string;
  /** Until the user folds or unfolds it. */
  startsOpen?: boolean;
  /** Something in it is opening (a calendar, suggestions): the card is scrolled into view as it grows. */
  growing?: boolean;
  /** At the end of the title's line, while unfolded, e.g. "Clear". */
  action?: ReactNode;
  /** For fields and boxes; rows reach the card's edges. */
  padded?: boolean;
  children: ReactNode;
}) {
  const open = useFilterGroupOpen(title, startsOpen);
  const reveal = useReveal();
  const top = useRef(0);
  const contentHeight = useRef(0);

  const toggle = () => {
    // A field folded away must not keep the keyboard.
    if (open) Keyboard.dismiss();
    else reveal({ y: top.current, height: HEADER_HEIGHT + contentHeight.current });
    setFilterGroupOpen(title, !open);
  };

  return (
    <View
      onLayout={(event) => {
        const { layout } = event.nativeEvent;
        top.current = layout.y;
        if (growing && open) reveal(layout);
      }}
      className="overflow-hidden rounded-2xl bg-surface">
      <View className="flex-row items-center" style={{ height: HEADER_HEIGHT }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={!open && summary ? `${title}, ${summary}` : title}
          accessibilityState={{ expanded: open }}
          onPress={toggle}
          className="h-full flex-1 flex-row items-center gap-3 pl-4 active:opacity-60">
          <Text className="flex-1 text-[13px] leading-[18px] font-semibold tracking-[0.1px] text-content-muted">{title}</Text>
          {!open && summary ? (
            <Text numberOfLines={1} className="max-w-[60%] text-sm text-content">
              {summary}
            </Text>
          ) : null}
        </Pressable>
        {open ? action : null}
        {/* The same press as the title's, so screen readers skip it. */}
        <Pressable
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          onPress={toggle}
          className="h-full justify-center pl-3 pr-4 active:opacity-60">
          <Chevron open={open} />
        </Pressable>
      </View>
      <Fold open={open}>
        <View
          onLayout={(event) => {
            contentHeight.current = event.nativeEvent.layout.height;
          }}
          className={padded ? 'gap-3 px-3 pb-3' : ''}>
          {children}
        </View>
      </Fold>
    </View>
  );
}

function OptionRow({
  label,
  selected,
  first,
  role,
  onPress,
}: {
  label: string;
  selected: boolean;
  first: boolean;
  role: 'radio' | 'checkbox';
  onPress: () => void;
}) {
  return (
    <>
      {first ? null : <View className="mx-4 h-px bg-border" />}
      <Pressable
        accessibilityRole={role}
        accessibilityState={{ checked: selected }}
        onPress={onPress}
        className="h-11 flex-row items-center justify-between gap-3 px-4 active:bg-surface-muted">
        <Text numberOfLines={1} className={`shrink text-base text-content ${selected ? 'font-semibold' : ''}`}>
          {label}
        </Text>
        {selected ? <Icon icon={ICONS.tick} size={20} tone="primary" /> : null}
      </Pressable>
    </>
  );
}

/** One choice out of a few, a row each. */
function OptionRows<V extends string>({
  title,
  options,
  value,
  onChange,
}: {
  title: string;
  options: readonly Option<V>[];
  value: V;
  onChange: (value: V) => void;
}) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={title} style={{ paddingBottom: LIST_END }}>
      {options.map((option, index) => (
        <OptionRow
          key={option.value}
          role="radio"
          first={index === 0}
          label={option.label}
          selected={option.value === value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

/** One choice out of a few. `startsOpen={false}` for a long list, or one of several that would push the rest far down. */
export function ChoiceCard<V extends string>({
  startsOpen,
  ...choice
}: {
  title: string;
  options: readonly Option<V>[];
  value: V;
  onChange: (value: V) => void;
  startsOpen?: boolean;
}) {
  const { title, options, value } = choice;
  return (
    <FilterCard
      title={title}
      startsOpen={startsOpen}
      summary={options.find((option) => option.value === value)?.label ?? value}>
      <OptionRows {...choice} />
    </FilterCard>
  );
}

/** Several of a few things, each ticked on its own. */
export function TickRows<K extends string>({
  options,
  isOn,
  onToggle,
}: {
  options: readonly { key: K; label: string }[];
  isOn: (key: K) => boolean;
  onToggle: (key: K) => void;
}) {
  return (
    <View style={{ paddingBottom: LIST_END }}>
      {options.map(({ key, label }, index) => (
        <OptionRow
          key={key}
          role="checkbox"
          first={index === 0}
          label={label}
          selected={isOn(key)}
          onPress={() => onToggle(key)}
        />
      ))}
    </View>
  );
}

/** A filter that is on or off, with what it does. */
export function SwitchCard({
  title,
  hint,
  value,
  onChange,
}: {
  title: string;
  hint: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View className="min-h-[66px] flex-row items-center gap-3 rounded-2xl bg-surface py-2.5 pl-4 pr-3">
      <View className="flex-1">
        <Text className="text-base font-semibold text-content">{title}</Text>
        <Text className="text-[13px] text-content-muted">{hint}</Text>
      </View>
      <Toggle size="large" label={title} hint={hint} value={value} onValueChange={onChange} />
    </View>
  );
}

/** The dates a record was made between. */
export function DateCard({ title, ...picker }: DateRangePickerProps & { title: string }) {
  const { value, pending, open, onChange, onOpenChange } = picker;
  return (
    <FilterCard
      padded
      title={title}
      growing={open}
      summary={value ? rangeLabel(value) : 'Any day'}
      action={
        value || pending ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Clear ${title.toLowerCase()}`}
            hitSlop={12}
            onPress={() => {
              onOpenChange(false);
              onChange('');
            }}
            className="active:opacity-60">
            <Text className="text-[13px] font-semibold text-primary">Clear</Text>
          </Pressable>
        ) : null
      }>
      <DateRangePicker {...picker} />
    </FilterCard>
  );
}

/** Reset and Apply, under what is wrong with the filters, if anything. */
export function FilterFooter({
  problem,
  canReset,
  onReset,
  onApply,
}: {
  problem?: string;
  canReset: boolean;
  onReset: () => void;
  onApply: () => void;
}) {
  return (
    <>
      {problem ? (
        <View className="px-1">
          <FieldError message={problem} />
        </View>
      ) : null}
      <View className="flex-row gap-2.5">
        <View className="w-24">
          <Button panel label="Reset" variant="secondary" disabled={!canReset} onPress={onReset} />
        </View>
        <View className="flex-1">
          <Button panel label="Apply" onPress={onApply} />
        </View>
      </View>
    </>
  );
}
