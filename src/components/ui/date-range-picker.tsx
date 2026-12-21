import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Animated from 'react-native-reanimated';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { DROPDOWN_IN } from '@/constants/motion';
import {
  formatDay,
  monthCells,
  parseRange,
  rangeLabel,
  sameDay,
  startOfDay,
  toDay,
  type CalendarCell,
} from '@/utils/calendar';

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * The month's cells in rows of seven. Rows of `flex-1` cells, not one wrapping row of 1/7 widths:
 * those rounded past the row's width on some phones and pushed Saturday onto the next line.
 */
const weeks = (cells: CalendarCell[]) =>
  Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));

type DateRangePickerProps = {
  /** "YYYY-MM-DD,YYYY-MM-DD", or "" for none. */
  value: string;
  /** Called with a whole range, or "" when cleared; never with half a range. */
  onChange: (value: string) => void;
  placeholder?: string;
  /** Whether the calendar is showing: the parent keeps one panel open at a time. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** A first day picked, waiting for the last. Held by the parent, so it can't be dropped unnoticed. */
  pending: Date | null;
  onPendingChange: (day: Date | null) => void;
};

/**
 * The web app's date range picker (shared/partials/filters/date-picker): a field showing the range
 * ("3 Nov – 10 Dec 2026"; the value stays the web's "YYYY-MM-DD,YYYY-MM-DD") with a clear button,
 * opening a month calendar under it. The first tap
 * picks the first day, a tap on or after it picks the last day and closes the calendar, a tap before
 * it starts again. Days after today can't be picked. Closing halfway keeps the range in use.
 */
export function DateRangePicker({
  value,
  onChange,
  placeholder = 'Select date range',
  open,
  onOpenChange,
  pending,
  onPendingChange,
}: DateRangePickerProps) {
  const today = startOfDay(new Date());
  const [view, setView] = useState(() => {
    const pivot = parseRange(value, today).from ?? today;
    return { year: pivot.getFullYear(), month: pivot.getMonth() };
  });

  const applied = parseRange(value, today);
  const from = pending ?? applied.from;
  const to = pending ? null : applied.to;
  const shown = pending ? `${formatDay(pending)} –` : value ? rangeLabel(value) : '';

  const toggle = () => {
    if (!open) {
      // Open on the month of the range in use, or this month.
      const pivot = applied.from ?? today;
      setView({ year: pivot.getFullYear(), month: pivot.getMonth() });
    }
    onOpenChange(!open);
  };

  const select = ({ date }: CalendarCell) => {
    if (date > today) return;
    if (pending && date >= pending) {
      onChange(`${toDay(pending)},${toDay(date)}`);
      onOpenChange(false);
      return;
    }
    onPendingChange(date);
  };

  const clear = () => {
    onOpenChange(false);
    onChange('');
  };

  const step = (by: number) =>
    setView(({ year, month }) => {
      const next = new Date(year, month + by, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  const atLastMonth = view.year === today.getFullYear() && view.month === today.getMonth();
  const monthLabel = new Date(view.year, view.month, 1).toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  return (
    <View className="gap-2">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={shown ? `Date range ${shown}` : placeholder}
        accessibilityState={{ expanded: open }}
        onPress={toggle}
        className="h-12 flex-row items-center gap-2 rounded-xl border border-field-border bg-field px-3">
        <Text
          numberOfLines={1}
          className={`flex-1 text-sm font-medium ${shown ? 'text-content' : 'text-content-muted'}`}>
          {shown || placeholder}
        </Text>
        {value || pending ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Clear date selection"
            hitSlop={8}
            onPress={clear}
            className="size-8 items-center justify-center rounded-full active:bg-surface-muted">
            <Icon icon={ICONS.clear} size={18} tone="muted" />
          </Pressable>
        ) : null}
        <Icon icon={ICONS.calendar} size={18} tone="muted" />
      </Pressable>

      {open ? (
        <Animated.View entering={DROPDOWN_IN} className="rounded-xl border border-border bg-surface p-3">
          <View className="mb-2 flex-row items-center justify-between">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous month"
              onPress={() => step(-1)}
              className="size-9 items-center justify-center rounded-lg active:bg-surface-muted">
              <Icon icon={ICONS.chevronLeft} size={18} />
            </Pressable>
            <Text className="text-sm font-semibold text-content">{monthLabel}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next month"
              accessibilityState={{ disabled: atLastMonth }}
              disabled={atLastMonth}
              onPress={() => step(1)}
              className={`size-9 items-center justify-center rounded-lg active:bg-surface-muted ${atLastMonth ? 'opacity-35' : ''}`}>
              <Icon icon={ICONS.chevronRight} size={18} />
            </Pressable>
          </View>

          <View className="mb-1 flex-row">
            {WEEKDAYS.map((day) => (
              <Text key={day} className="flex-1 text-center text-[11px] font-semibold text-content-muted">
                {day}
              </Text>
            ))}
          </View>

          {weeks(monthCells(view.year, view.month)).map((week) => (
            <View key={week[0].key} className="flex-row">
              {week.map((cell) => {
                const disabled = cell.date > today;
                const edge = (from && sameDay(cell.date, from)) || (to && sameDay(cell.date, to));
                const inRange = !!from && !!to && cell.date > from && cell.date < to;
                const tone = disabled
                  ? 'text-content-muted opacity-40'
                  : edge
                    ? 'font-semibold text-on-primary'
                    : inRange
                      ? 'text-sky-900 dark:text-sky-100'
                      : cell.inMonth
                        ? 'text-content'
                        : 'text-content-muted';
                return (
                  <View key={cell.key} className="flex-1 p-0.5">
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={cell.date.toLocaleDateString(undefined, { dateStyle: 'full' })}
                      accessibilityState={{ disabled, selected: !!edge }}
                      disabled={disabled}
                      onPress={() => select(cell)}
                      className={`h-8 items-center justify-center rounded-lg ${
                        edge ? 'bg-primary' : inRange ? 'bg-sky-100 dark:bg-sky-900/50' : 'active:bg-surface-muted'
                      }`}>
                      <Text className={`text-[13px] ${tone}`}>{cell.date.getDate()}</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ))}

          <Text className="mt-2 text-center text-[13px] text-content-muted">
            {pending ? 'Now pick the last day' : 'Pick the first day'}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  );
}
