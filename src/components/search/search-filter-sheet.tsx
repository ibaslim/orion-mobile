import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';

import { IocQueryBuilder } from '@/components/search/ioc-query-builder';
import { Chip } from '@/components/search/section-chips';
import { Button } from '@/components/ui/button';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { FieldError } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import {
  NETWORKS,
  PASSWORD_CHARACTERS,
  PLATFORMS,
  type DeepFilters,
  type IocFilters,
  type PasswordScheme,
  type SearchFilters,
} from '@/constants/search-filters';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import type { SearchMode } from '@/services/search';
import {
  buildIocQuery,
  hasBuilderValues,
  newBuilderRow,
  parseIocQuery,
  rowError,
  type IocBuilderRow,
} from '@/utils/ioc-builder';
import { clearFilters, filterCount } from '@/utils/search-filters';

type SearchFilterSheetProps = {
  visible: boolean;
  /** The tab the sheet filters; the other tab's filters are kept as they are. */
  mode: SearchMode;
  filters: SearchFilters;
  /** The sheet's name, when it isn't the tab's. */
  title?: string;
  /** IOC: also offer the web's Password Scheme Filter (the Stealerlogs screen). */
  passwordScheme?: boolean;
  /** The search text in use: a field query opens the IOC builder on its rows. */
  query: string;
  onClose: () => void;
  /**
   * The filters as set when "Show results" is pressed, and for IOC the builder's query: a new query
   * to search, "" when every row was emptied, undefined when the builder wasn't used.
   */
  onApply: (filters: SearchFilters, query?: string) => void;
};

export function Group({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <View className="gap-0.5">
        <Text className="text-sm font-medium text-content-muted">{title}</Text>
        {hint ? <Text className="text-[13px] text-content-muted">{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

/** One choice out of a few, as a wrapping row of chips. */
export function Choices<V extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: V; label: string }[];
  value: V;
  onChange: (value: V) => void;
}) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {options.map((option) => (
        <Chip
          key={option.value}
          label={option.label}
          selected={value === option.value}
          onPress={() => onChange(option.value)}
        />
      ))}
    </View>
  );
}

/** What the date picker needs from the sheet: whether it is open, and a half-picked range. */
type CalendarState = Pick<
  Parameters<typeof DateRangePicker>[0],
  'open' | 'onOpenChange' | 'pending' | 'onPendingChange'
>;

/** The web app's IOC filter: a date range, picked on a calendar as the web's date picker does. */
function IocSections({
  filters,
  onChange,
  calendar,
}: {
  filters: IocFilters;
  onChange: (filters: IocFilters) => void;
  calendar: CalendarState;
}) {
  return (
    <Group title="Date range">
      <DateRangePicker
        {...calendar}
        value={filters.daterange}
        onChange={(daterange) => onChange({ ...filters, daterange })}
      />
    </Group>
  );
}

/** The longest password length that can be asked for, in digits. */
const LENGTH_DIGITS = 3;

/** A length as typed: digits only, and none (or 0) for no limit. */
const toLength = (text: string) => Number(text.replace(/\D/g, '')) || null;

const lengthsCross = ({ minLength, maxLength }: PasswordScheme) =>
  minLength !== null && maxLength !== null && minLength > maxLength;

/** The web's Password Scheme Filter: a length range, and the kinds of character the password must have. */
function PasswordSection({
  scheme,
  onChange,
  onFocus,
  onBlur,
}: {
  scheme: PasswordScheme;
  onChange: (scheme: PasswordScheme) => void;
  onFocus: () => void;
  onBlur: () => void;
}) {
  const length = (key: 'minLength' | 'maxLength', label: string) => (
    <View className="flex-1">
      <TextField
        label={label}
        value={scheme[key] === null ? '' : String(scheme[key])}
        onChangeText={(text) => onChange({ ...scheme, [key]: toLength(text) })}
        placeholder="Any"
        keyboardType="number-pad"
        maxLength={LENGTH_DIGITS}
        onFocus={onFocus}
        onBlur={onBlur}
      />
    </View>
  );
  return (
    <Group title="Password" hint="Only records whose password has this length and these characters">
      <View className="flex-row gap-3">
        {length('minLength', 'Min length')}
        {length('maxLength', 'Max length')}
      </View>
      <View className="flex-row flex-wrap gap-2">
        {PASSWORD_CHARACTERS.map(({ key, label }) => (
          <Chip
            key={key}
            label={label}
            selected={scheme[key]}
            onPress={() => onChange({ ...scheme, [key]: !scheme[key] })}
          />
        ))}
      </View>
    </Group>
  );
}

/** The web app's Deep Search filters: network type, creation date range (on the calendar, as IOC's) and platform. */
function DeepSections({
  filters,
  onChange,
  calendar,
}: {
  filters: DeepFilters;
  onChange: (filters: DeepFilters) => void;
  calendar: CalendarState;
}) {
  return (
    <>
      <Group title="Network type">
        <Choices options={NETWORKS} value={filters.network} onChange={(network) => onChange({ ...filters, network })} />
      </Group>
      <Group title="Creation date range">
        <DateRangePicker
          {...calendar}
          value={filters.daterange}
          onChange={(daterange) => onChange({ ...filters, daterange })}
        />
      </Group>
      <Group title="Platform">
        <Choices
          options={PLATFORMS}
          value={filters.platform}
          onChange={(platform) => onChange({ ...filters, platform })}
        />
      </Group>
    </>
  );
}

/**
 * Search filters for the open tab, in the shared bottom sheet (swipe the header down, tap outside or
 * use back to close). Edits stay in the sheet until "Show results"; each opening starts from the
 * filters in use.
 */
export function SearchFilterSheet({
  visible,
  mode,
  filters,
  title,
  passwordScheme = false,
  query,
  onClose,
  onApply,
}: SearchFilterSheetProps) {
  const [draft, setDraft] = useState(filters);
  const [wasVisible, setWasVisible] = useState(visible);
  const [rows, setRows] = useState<IocBuilderRow[]>(() => [newBuilderRow()]);
  /** The search in use was a field query, read into the builder's rows. */
  const [fromQuery, setFromQuery] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  /** The one open dropdown: 'date' for the calendar, else the id of the row choosing its field. */
  const [panel, setPanel] = useState<string | null>(null);
  /** The calendar's first day, while the last isn't picked yet. */
  const [pendingDay, setPendingDay] = useState<Date | null>(null);
  /** "Show results" was pressed with only the first day picked. */
  const [dayMissing, setDayMissing] = useState(false);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const rowPositions = useRef(new Map<string, number>());
  const passwordPosition = useRef(0);
  const [typingLength, setTypingLength] = useState(false);
  const keyboardHeight = useKeyboardHeight();

  // The sheet gets shorter when the keyboard opens: bring the length fields back above it.
  useEffect(() => {
    if (typingLength && keyboardHeight > 0) scroll.current?.scrollTo({ y: passwordPosition.current, animated: true });
  }, [typingLength, keyboardHeight]);
  // Again once it has its new height, which it takes when the keyboard has stopped: until then it can't scroll as far.
  const onListLayout = () => {
    if (typingLength && keyboardHeight > 0) scroll.current?.scrollTo({ y: passwordPosition.current, animated: true });
  };

  // The sheet stays built, so it would open where it was last scrolled to.
  useEffect(() => {
    if (visible) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [visible]);

  // Start each opening from the applied filters and search (state adjusted during render, not in an effect).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      const parsed = parseIocQuery(query);
      setDraft(filters);
      setRows(parsed.length > 0 ? parsed : [newBuilderRow()]);
      setFromQuery(parsed.length > 0);
      setShowErrors(false);
      setPanel(null);
      setPendingDay(null);
      setDayMissing(false);
    }
  }

  const ioc = mode === 'ioc';
  const empty = filterCount(draft, mode) === 0 && (!ioc || !hasBuilderValues(rows));

  /** Opens one dropdown (or none), closing the keyboard and any other. A half-picked range is dropped. */
  const showPanel = (next: string | null) => {
    Keyboard.dismiss();
    setPanel(next);
    setPendingDay(null);
    setDayMissing(false);
  };
  const calendar: CalendarState = {
    open: panel === 'date',
    onOpenChange: (open) => showPanel(open ? 'date' : null),
    pending: pendingDay,
    onPendingChange: (day) => {
      setPendingDay(day);
      setDayMissing(false);
    },
  };
  const invalidRow = ioc && showErrors ? rows.find((row) => rowError(row)) : undefined;
  const problem =
    dayMissing && pendingDay
      ? 'Pick the last day, or clear the date range'
      : invalidRow
        ? 'Check the highlighted field'
        : showErrors && lengthsCross(draft.ioc.password)
          ? 'Max length can’t be less than min length'
          : undefined;

  const apply = () => {
    // Half a range can't be searched, and leaving it out unsaid would look like it had been applied.
    if (pendingDay) return setDayMissing(true);
    if (!ioc) return onApply(draft);
    if (lengthsCross(draft.ioc.password)) return setShowErrors(true);
    if (hasBuilderValues(rows)) {
      // Nothing is searched while a value is wrong: the rows show why, scrolled into view.
      const wrong = rows.find((row) => rowError(row));
      if (wrong) {
        Keyboard.dismiss();
        scroll.current?.scrollTo({ y: rowPositions.current.get(wrong.id) ?? 0 });
        return setShowErrors(true);
      }
      return onApply(draft, buildIocQuery(rows));
    }
    // Every row emptied of the field query in use: that search goes too.
    onApply(draft, fromQuery ? '' : undefined);
  };

  return (
    <Sheet
      keepBuilt
      visible={visible}
      onClose={onClose}
      title={title ?? (ioc ? 'IOC filters' : 'Deep Search filters')}
      footer={
        <>
          {problem ? <FieldError message={problem} /> : null}
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button
                label="Clear all"
                variant="secondary"
                disabled={empty && !pendingDay}
                onPress={() => {
                  setDraft((current) => clearFilters(current, mode));
                  setRows([newBuilderRow()]);
                  setShowErrors(false);
                  showPanel(null);
                }}
              />
            </View>
            <View className="flex-[2]">
              <Button label="Show results" onPress={apply} />
            </View>
          </View>
        </>
      }>
      <ScrollView
        ref={scroll}
        onLayout={onListLayout}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerClassName="gap-6 px-6 pb-2 pt-1">
        {ioc ? (
          <>
            <Group title="Match fields">
              <IocQueryBuilder
                rows={rows}
                showErrors={showErrors}
                openRow={panel}
                onOpenRowChange={showPanel}
                onRowPosition={(id, y) => rowPositions.current.set(id, y)}
                onChange={(next) => {
                  setRows(next);
                  if (next.length !== rows.length) setShowErrors(false);
                }}
              />
            </Group>
            {passwordScheme ? (
              <View onLayout={(event) => (passwordPosition.current = event.nativeEvent.layout.y)}>
                <PasswordSection
                  scheme={draft.ioc.password}
                  onChange={(password) => setDraft((current) => ({ ...current, ioc: { ...current.ioc, password } }))}
                  onFocus={() => {
                    if (panel) {
                      setPanel(null);
                      setPendingDay(null);
                      setDayMissing(false);
                    }
                    setTypingLength(true);
                  }}
                  onBlur={() => setTypingLength(false)}
                />
              </View>
            ) : null}
            <IocSections
              calendar={calendar}
              filters={draft.ioc}
              onChange={(next) => setDraft((current) => ({ ...current, ioc: next }))}
            />
          </>
        ) : (
          <DeepSections
            calendar={calendar}
            filters={draft.deep}
            onChange={(deep) => setDraft((current) => ({ ...current, deep }))}
          />
        )}
      </ScrollView>
    </Sheet>
  );
}
