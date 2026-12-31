import { useState } from 'react';
import { Keyboard } from 'react-native';

import { LookupField } from '@/components/module/lookup-field';
import {
  ChoiceCard,
  DateCard,
  FilterCard,
  FilterFooter,
  SwitchCard,
} from '@/components/search/filter-cards';
import { halfRangeProblem, type HalfRange } from '@/components/ui/date-range-picker';
import { SideSheet } from '@/components/ui/side-sheet';
import {
  CONTENT_TYPES,
  MATCH_TYPES,
  NO_MODULE_FILTERS,
  SOCIAL_PLATFORMS,
  THREAT_TYPES,
  type FieldKey,
  type ModuleFilters,
} from '@/constants/module-filters';
import type { ReportModule } from '@/constants/report-modules';
import { NETWORKS } from '@/constants/search-filters';
import { setFilterGroupOpen } from '@/lib/filter-groups';
import { moduleFilterChips, withField } from '@/utils/search-filters';

const DATES = 'Creation date';

/**
 * A report module's filters, in the shared side sheet. Edits stay in the sheet until "Apply"; each
 * opening starts from the filters in use.
 */
export function ModuleFilterSheet({
  module,
  visible,
  filters,
  onClose,
  onApply,
}: {
  /** As its open tab has it (`moduleAt`). */
  module: ReportModule;
  visible: boolean;
  filters: ModuleFilters;
  onClose: () => void;
  onApply: (filters: ModuleFilters) => void;
}) {
  const [draft, setDraft] = useState(filters);
  const [wasVisible, setWasVisible] = useState(visible);
  const [calendarOpen, setCalendarOpen] = useState(false);
  /** One end of the date range, while the other isn't picked yet. */
  const [pendingRange, setPendingRange] = useState<HalfRange | null>(null);
  /** "Apply" was pressed with only one end picked. */
  const [dayMissing, setDayMissing] = useState(false);
  /** The lookup field being typed in, whose suggestions show. */
  const [lookup, setLookup] = useState<FieldKey | null>(null);

  const showCalendar = (open: boolean) => {
    if (open) {
      Keyboard.dismiss();
      setLookup(null);
    }
    setCalendarOpen(open);
    setPendingRange(null);
    setDayMissing(false);
  };

  // Start each opening from the applied filters (state adjusted during render, not in an effect).
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setDraft(filters);
      setLookup(null);
      showCalendar(false);
    }
  }

  const set = (next: Partial<ModuleFilters>) => setDraft((current) => ({ ...current, ...next }));
  const setField = (key: FieldKey, value: string) =>
    setDraft((current) => ({ ...current, fields: withField(current.fields, key, value) }));

  const apply = () => {
    if (pendingRange) {
      setFilterGroupOpen(DATES, true);
      return setDayMissing(true);
    }
    Keyboard.dismiss();
    // Typed values lose their stray spaces only now, so a space can be typed between words.
    const fields = (module.lookups ?? []).reduce(
      (current, { key }) => withField(current, key, current[key]?.trim() ?? ''),
      draft.fields,
    );
    onApply({ ...draft, fields });
  };

  const everySection = draft.section === 'all';
  const choices = module.choices ?? [];

  return (
    <SideSheet
      visible={visible}
      onClose={onClose}
      title="Filters"
      footer={
        <FilterFooter
          problem={dayMissing && pendingRange ? halfRangeProblem(pendingRange) : undefined}
          canReset={moduleFilterChips(module, draft).length > 0 || !!pendingRange}
          onReset={() => {
            // The open tab isn't in the sheet, so resetting keeps it.
            setDraft({ ...NO_MODULE_FILTERS, section: draft.section });
            showCalendar(false);
          }}
          onApply={apply}
        />
      }>
      {module.noNetwork ? null : (
        <ChoiceCard
          title="Network"
          options={NETWORKS}
          value={draft.network}
          onChange={(network) => set({ network })}
        />
      )}
      <DateCard
        title={DATES}
        open={calendarOpen}
        onOpenChange={showCalendar}
        pending={pendingRange}
        onPendingChange={(range) => {
          setPendingRange(range);
          setDayMissing(false);
        }}
        value={draft.daterange}
        onChange={(daterange) => set({ daterange })}
      />
      {module.extraFilters.includes('safe') ? (
        <SwitchCard
          title="Safe search"
          hint="Filter unsafe results"
          value={draft.safe === 'yes'}
          onChange={(on) => set({ safe: on ? 'yes' : 'no' })}
        />
      ) : null}
      <ChoiceCard
        startsOpen={false}
        title="Match words"
        options={module.noSemantic ? MATCH_TYPES.filter(({ value }) => value !== 'semantic') : MATCH_TYPES}
        value={draft.match}
        onChange={(match) => set({ match })}
      />
      {module.extraFilters.includes('platform') && everySection ? (
        <ChoiceCard
          startsOpen={false}
          title="Platform"
          options={SOCIAL_PLATFORMS}
          value={draft.platform}
          onChange={(platform) => set({ platform })}
        />
      ) : null}
      {module.extraFilters.includes('threatType') && everySection ? (
        <ChoiceCard
          title="Threat type"
          options={THREAT_TYPES}
          value={draft.threatType}
          onChange={(threatType) => set({ threatType })}
        />
      ) : null}
      {choices.map(({ key, title, options }) => (
        <ChoiceCard
          key={key}
          // Several in full would push the fields under them far down.
          startsOpen={choices.length === 1}
          title={title}
          options={options}
          value={draft.fields[key] ?? ''}
          onChange={(value) => setField(key, value)}
        />
      ))}
      {module.lookups?.map((item) => (
        <FilterCard
          key={item.key}
          padded
          title={item.title}
          summary={draft.fields[item.key]}
          growing={lookup === item.key}>
          <LookupField
            lookup={item}
            value={draft.fields[item.key] ?? ''}
            open={lookup === item.key}
            onFocus={() => setLookup(item.key)}
            onDone={() => setLookup(null)}
            onChange={(value) => setField(item.key, value)}
          />
        </FilterCard>
      ))}
      {module.extraFilters.includes('contentType') ? (
        <ChoiceCard
          title="Content type"
          options={CONTENT_TYPES}
          value={draft.contentType}
          onChange={(contentType) => set({ contentType })}
        />
      ) : null}
    </SideSheet>
  );
}
