import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  sameDay,
  startOfDay,
  toDay,
  type CalendarCell,
} from '@/utils/calendar';

/** One for all the cells: `toLocaleDateString` made a new one for each, about 50 ms a month on Android. */
const FULL_DAY = new Intl.DateTimeFormat(undefined, { dateStyle: 'full' });

const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/**
 * The month's cells in rows of seven. Rows of `flex-1` cells, not one wrapping row of 1/7 widths:
 * those rounded past the row's width on some phones and pushed Saturday onto the next line.
 */
const weeks = (cells: CalendarCell[]) =>
  Array.from({ length: cells.length / 7 }, (_, row) => cells.slice(row * 7, row * 7 + 7));

/** A range with one end picked so far. */
export type HalfRange = { from: Date | null; to: Date | null };

/** What to tell someone who applies half a range: it can't be searched, so it is asked for, not dropped unsaid. */
export const halfRangeProblem = ({ from }: HalfRange) =>
  `Pick the ${from ? 'last' : 'first'} day, or clear the dates`;

export type DateRangePickerProps = {
  /** "YYYY-MM-DD,YYYY-MM-DD", or "" for none. */
  value: string;
  /** Called with a whole range, or "" when cleared; never with half a range. */
  onChange: (value: string) => void;
  /** Whether the calendar is showing: the parent keeps one panel open at a time. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** One end picked, waiting for the other. Held by the parent, so it can't be dropped unnoticed. */
  pending: HalfRange | null;
  onPendingChange: (range: HalfRange) => void;
};

type Side = keyof HalfRange;

function DayBox({ label, day, active, onPress }: { label: string; day: Date | null; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${day ? formatDay(day) : 'any day'}`}
      accessibilityState={{ expanded: active }}
      onPress={onPress}
      className={`h-14 flex-1 flex-row items-center gap-2 rounded-xl border bg-page px-2.5 active:opacity-70 ${active ? 'border-primary' : 'border-transparent'}`}>
      <View className="flex-1">
        <Text className="text-xs text-content-muted">{label}</Text>
        <Text numberOfLines={1} className={`text-sm ${day ? 'text-content' : 'text-content-muted'}`}>
          {day ? formatDay(day) : 'Any day'}
        </Text>
      </View>
      <Icon icon={ICONS.calendar} size={18} tone="muted" />
    </Pressable>
  );
}

/** Memoised: a day picked redraws the cells it changes, not the whole month, which took 0.2 to 0.4 s on the emulator. */
const DayCell = memo(function DayCell({
  cell,
  disabled,
  edge,
  inRange,
  onPress,
}: {
  cell: CalendarCell;
  disabled: boolean;
  /** The first or last day of the range. */
  edge: boolean;
  inRange: boolean;
  onPress: (cell: CalendarCell) => void;
}) {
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
    <View className="flex-1 p-0.5">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={FULL_DAY.format(cell.date)}
        accessibilityState={{ disabled, selected: edge }}
        disabled={disabled}
        onPress={() => onPress(cell)}
        className={`h-8 items-center justify-center rounded-lg ${
          edge ? 'bg-primary' : inRange ? 'bg-sky-100 dark:bg-sky-900/50' : 'active:bg-surface-muted'
        }`}>
        <Text className={`text-[13px] ${tone}`}>{cell.date.getDate()}</Text>
      </Pressable>
    </View>
  );
});

/**
 * A date range as two boxes, From and To, from the Figma design (the value stays the web's
 * "YYYY-MM-DD,YYYY-MM-DD"). Either opens a month calendar under them, which picks that end; with one end
 * missing it goes on to the other, and with both it closes. An end picked past the other one clears that one.
 * Days after today can't be picked. Closing halfway keeps the range in use.
 */
export function DateRangePicker({ value, onChange, open, onOpenChange, pending, onPendingChange }: DateRangePickerProps) {
  const today = startOfDay(new Date());
  const [view, setView] = useState({ year: today.getFullYear(), month: today.getMonth() });
  /** The end the calendar is picking. */
  const [side, setSide] = useState<Side>('from');

  const applied = parseRange(value, today);
  const { from, to } = pending ?? applied;

  const press = (next: Side) => {
    if (open && side === next) return onOpenChange(false);
    setSide(next);
    if (open) return;
    // Open on the month of the day in use, or this month.
    const pivot = applied[next] ?? today;
    setView({ year: pivot.getFullYear(), month: pivot.getMonth() });
    onOpenChange(true);
  };

  const select = ({ date }: CalendarCell) => {
    if (date > today) return;
    const next = { from, to, [side]: date };
    if (next.from && next.to && next.from > next.to) next[side === 'from' ? 'to' : 'from'] = null;
    if (next.from && next.to) {
      onChange(`${toDay(next.from)},${toDay(next.to)}`);
      onOpenChange(false);
      return;
    }
    onPendingChange(next);
    setSide(side === 'from' ? 'to' : 'from');
  };

  // Always the same function, for the cells: it calls the current `select`.
  const selectRef = useRef(select);
  useEffect(() => {
    selectRef.current = select;
  });
  const pick = useCallback((cell: CalendarCell) => selectRef.current(cell), []);
  const month = useMemo(() => weeks(monthCells(view.year, view.month)), [view.year, view.month]);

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
    <View className="gap-3">
      <View className="flex-row gap-2">
        <DayBox label="From" day={from} active={open && side === 'from'} onPress={() => press('from')} />
        <DayBox label="To" day={to} active={open && side === 'to'} onPress={() => press('to')} />
      </View>

      {open ? (
        <Animated.View entering={DROPDOWN_IN}>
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

          {month.map((week) => (
            <View key={week[0].key} className="flex-row">
              {week.map((cell) => (
                <DayCell
                  key={cell.key}
                  cell={cell}
                  disabled={cell.date > today}
                  edge={!!(from && sameDay(cell.date, from)) || !!(to && sameDay(cell.date, to))}
                  inRange={!!from && !!to && cell.date > from && cell.date < to}
                  onPress={pick}
                />
              ))}
            </View>
          ))}
        </Animated.View>
      ) : null}
    </View>
  );
}
