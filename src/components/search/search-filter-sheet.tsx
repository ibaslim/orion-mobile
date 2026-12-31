import { useRef, useState } from 'react';
import { Keyboard, View } from 'react-native';

import { ChoiceCard, DateCard, FilterCard, FilterFooter, TickRows } from '@/components/search/filter-cards';
import { IocQueryBuilder } from '@/components/search/ioc-query-builder';
import { halfRangeProblem, type HalfRange } from '@/components/ui/date-range-picker';
import { SideSheet, type SideSheetRef } from '@/components/ui/side-sheet';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import {
  NETWORKS,
  PASSWORD_CHARACTERS,
  PLATFORMS,
  type PasswordScheme,
  type SearchFilters,
} from '@/constants/search-filters';
import { setFilterGroupOpen } from '@/lib/filter-groups';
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
  /** IOC: also offer the web's Password Scheme Filter (the Stealerlogs screen). */
  passwordScheme?: boolean;
  /** The search text in use: a field query opens the IOC builder on its rows. */
  query: string;
  onClose: () => void;
  /**
   * The filters as set when "Apply" is pressed, and for IOC the builder's query: a new query
   * to search, "" when every row was emptied, undefined when the builder wasn't used.
   */
  onApply: (filters: SearchFilters, query?: string) => void;
};

// The groups' names, also used to unfold one that needs a correction.
const FIELDS = 'Match fields';
const PASSWORD = 'Password';
const IOC_DATES = 'Date';
const DEEP_DATES = 'Creation date';

function fieldSummary(rows: IocBuilderRow[]): string | undefined {
  const filled = rows.filter((row) => row.value.trim()).length;
  return filled ? `${filled} ${filled === 1 ? 'field' : 'fields'}` : undefined;
}

function passwordSummary({ minLength, maxLength, ...characters }: PasswordScheme): string {
  const length =
    minLength !== null && maxLength !== null
      ? `${minLength} to ${maxLength} long`
      : minLength !== null
        ? `${minLength}+ long`
        : maxLength !== null
          ? `Up to ${maxLength} long`
          : null;
  const kinds = PASSWORD_CHARACTERS.filter(({ key }) => characters[key]).map(({ label }) => label);
  return [length, ...kinds].filter(Boolean).join(', ') || 'Any';
}

/** The longest password length that can be asked for, in digits. */
const LENGTH_DIGITS = 3;

/** A length as typed: digits only, and none (or 0) for no limit. */
const toLength = (text: string) => Number(text.replace(/\D/g, '')) || null;

const lengthsCross = ({ minLength, maxLength }: PasswordScheme) =>
  minLength !== null && maxLength !== null && minLength > maxLength;

/** The web's Password Scheme Filter: a length range, and the kinds of character the password must have. */
function PasswordCard({
  scheme,
  onChange,
  onFocus,
}: {
  scheme: PasswordScheme;
  onChange: (scheme: PasswordScheme) => void;
  onFocus: () => void;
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
      />
    </View>
  );
  return (
    <FilterCard title={PASSWORD} summary={passwordSummary(scheme)}>
      <View className="gap-3 px-3 pb-2">
        <Text className="px-1 text-[13px] text-content-muted">
          Only records whose password has this length and these characters
        </Text>
        <View className="flex-row gap-3">
          {length('minLength', 'Min length')}
          {length('maxLength', 'Max length')}
        </View>
      </View>
      <TickRows
        options={PASSWORD_CHARACTERS}
        isOn={(key) => scheme[key]}
        onToggle={(key) => onChange({ ...scheme, [key]: !scheme[key] })}
      />
    </FilterCard>
  );
}

/**
 * Search filters for the open tab, in the shared side sheet: Deep Search has the web's network type, creation
 * date range and platform; IOC its field builder and date range. Edits stay in the sheet until "Apply"; each
 * opening starts from the filters in use.
 */
export function SearchFilterSheet({
  visible,
  mode,
  filters,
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
  /** One end of the date range, while the other isn't picked yet. */
  const [pendingRange, setPendingRange] = useState<HalfRange | null>(null);
  /** "Apply" was pressed with only one end picked. */
  const [dayMissing, setDayMissing] = useState(false);
  const sheet = useRef<SideSheetRef>(null);
  const rowPositions = useRef(new Map<string, number>());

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
      setPendingRange(null);
      setDayMissing(false);
    }
  }

  const ioc = mode === 'ioc';
  const empty = filterCount(draft, mode) === 0 && (!ioc || !hasBuilderValues(rows));

  /** Opens one dropdown (or none), closing the keyboard and any other. A half-picked range is dropped. */
  const showPanel = (next: string | null) => {
    Keyboard.dismiss();
    setPanel(next);
    setPendingRange(null);
    setDayMissing(false);
  };
  const calendar = {
    open: panel === 'date',
    onOpenChange: (open: boolean) => showPanel(open ? 'date' : null),
    pending: pendingRange,
    onPendingChange: (range: HalfRange) => {
      setPendingRange(range);
      setDayMissing(false);
    },
  };
  const invalidRow = ioc && showErrors ? rows.find((row) => rowError(row)) : undefined;
  const problem =
    dayMissing && pendingRange
      ? halfRangeProblem(pendingRange)
      : invalidRow
        ? 'Check the highlighted field'
        : showErrors && lengthsCross(draft.ioc.password)
          ? 'Max length can’t be less than min length'
          : undefined;

  const apply = () => {
    // Half a range can't be searched, and leaving it out unsaid would look like it had been applied.
    if (pendingRange) {
      setFilterGroupOpen(ioc ? IOC_DATES : DEEP_DATES, true);
      return setDayMissing(true);
    }
    if (!ioc) return onApply(draft);
    if (lengthsCross(draft.ioc.password)) {
      setFilterGroupOpen(PASSWORD, true);
      return setShowErrors(true);
    }
    if (hasBuilderValues(rows)) {
      // Nothing is searched while a value is wrong: the rows show why, scrolled into view.
      const wrong = rows.find((row) => rowError(row));
      if (wrong) {
        Keyboard.dismiss();
        setFilterGroupOpen(FIELDS, true);
        sheet.current?.scrollTo(rowPositions.current.get(wrong.id) ?? 0);
        return setShowErrors(true);
      }
      return onApply(draft, buildIocQuery(rows));
    }
    // Every row emptied of the field query in use: that search goes too.
    onApply(draft, fromQuery ? '' : undefined);
  };

  return (
    <SideSheet
      ref={sheet}
      visible={visible}
      onClose={onClose}
      title="Filters"
      footer={
        <FilterFooter
          problem={problem}
          canReset={!empty || !!pendingRange}
          onReset={() => {
            setDraft((current) => clearFilters(current, mode));
            setRows([newBuilderRow()]);
            setShowErrors(false);
            showPanel(null);
          }}
          onApply={apply}
        />
      }>
      {ioc ? (
        <>
          <FilterCard padded title={FIELDS} summary={fieldSummary(rows)}>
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
          </FilterCard>
          {passwordScheme ? (
            <PasswordCard
              scheme={draft.ioc.password}
              onChange={(password) => setDraft((current) => ({ ...current, ioc: { ...current.ioc, password } }))}
              onFocus={() => {
                if (!panel) return;
                setPanel(null);
                setPendingRange(null);
                setDayMissing(false);
              }}
            />
          ) : null}
          <DateCard
            {...calendar}
            title={IOC_DATES}
            value={draft.ioc.daterange}
            onChange={(daterange) => setDraft((current) => ({ ...current, ioc: { ...current.ioc, daterange } }))}
          />
        </>
      ) : (
        <>
          <ChoiceCard
            title="Network"
            options={NETWORKS}
            value={draft.deep.network}
            onChange={(network) => setDraft((current) => ({ ...current, deep: { ...current.deep, network } }))}
          />
          <DateCard
            {...calendar}
            title={DEEP_DATES}
            value={draft.deep.daterange}
            onChange={(daterange) => setDraft((current) => ({ ...current, deep: { ...current.deep, daterange } }))}
          />
          <ChoiceCard
            title="Platform"
            options={PLATFORMS}
            value={draft.deep.platform}
            onChange={(platform) => setDraft((current) => ({ ...current, deep: { ...current.deep, platform } }))}
          />
        </>
      )}
    </SideSheet>
  );
}
