import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, ScrollView, View } from 'react-native';

import { LookupField } from '@/components/module/lookup-field';
import { Choices, Group } from '@/components/search/search-filter-sheet';
import { Button } from '@/components/ui/button';
import { DateRangePicker } from '@/components/ui/date-range-picker';
import { FieldError } from '@/components/ui/field';
import { Sheet } from '@/components/ui/sheet';
import {
  CONTENT_TYPES,
  EXPLOIT_CHOICES,
  EXPLOIT_LOOKUPS,
  MATCH_TYPES,
  NO_MODULE_FILTERS,
  SAFE_SEARCH,
  SOCIAL_PLATFORMS,
  THREAT_TYPES,
  type ExploitField,
  type ExploitLookup,
  type ModuleFilters,
} from '@/constants/module-filters';
import type { ReportModule } from '@/constants/report-modules';
import { NETWORKS } from '@/constants/search-filters';
import { useKeyboardHeight } from '@/hooks/use-keyboard-height';
import { moduleFilterChips, withExploitField } from '@/utils/search-filters';

/**
 * A report module's filters, in the shared bottom sheet. Edits stay in the sheet until "Show
 * results"; each opening starts from the filters in use.
 */
export function ModuleFilterSheet({
  module,
  visible,
  filters,
  onClose,
  onApply,
}: {
  module: ReportModule;
  visible: boolean;
  filters: ModuleFilters;
  onClose: () => void;
  onApply: (filters: ModuleFilters) => void;
}) {
  const [draft, setDraft] = useState(filters);
  const [wasVisible, setWasVisible] = useState(visible);
  const [calendarOpen, setCalendarOpen] = useState(false);
  /** The calendar's first day, while the last isn't picked yet. */
  const [pendingDay, setPendingDay] = useState<Date | null>(null);
  /** "Show results" was pressed with only the first day picked. */
  const [dayMissing, setDayMissing] = useState(false);

  /** The lookup field being typed in, whose suggestions show. */
  const [lookup, setLookup] = useState<ExploitLookup | null>(null);
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  const lookupPositions = useRef(new Map<ExploitLookup, number>());
  const keyboardHeight = useKeyboardHeight();

  // The sheet gets shorter when the keyboard opens: bring the field back above it, with room for its
  // suggestions. Modals aren't covered by the app's keyboard-aware scroll views.
  useEffect(() => {
    if (!lookup || keyboardHeight === 0) return;
    const y = lookupPositions.current.get(lookup);
    if (y !== undefined) scroll.current?.scrollTo({ y, animated: true });
  }, [lookup, keyboardHeight]);

  const showCalendar = (open: boolean) => {
    if (open) {
      Keyboard.dismiss();
      setLookup(null);
    }
    setCalendarOpen(open);
    setPendingDay(null);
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
  const setField = (key: ExploitField, value: string) =>
    setDraft((current) => ({ ...current, exploit: withExploitField(current.exploit, key, value) }));

  const apply = () => {
    // Half a range can't be searched, so it is asked for rather than dropped unsaid.
    if (pendingDay) return setDayMissing(true);
    Keyboard.dismiss();
    // Typed values lose their stray spaces only now, so a space can be typed between words.
    const exploit = EXPLOIT_LOOKUPS.reduce(
      (fields, { key }) => withExploitField(fields, key, fields[key]?.trim() ?? ''),
      draft.exploit,
    );
    onApply({ ...draft, exploit });
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={`${module.title} filters`}
      footer={
        <>
          {dayMissing && pendingDay ? <FieldError message="Pick the last day, or clear the date range" /> : null}
          <View className="flex-row gap-3">
            <View className="flex-1">
              <Button
                label="Clear all"
                variant="secondary"
                disabled={moduleFilterChips(draft).length === 0 && !pendingDay}
                onPress={() => {
                  // The open tab isn't in the sheet, so clearing keeps it.
                  setDraft({ ...NO_MODULE_FILTERS, section: draft.section });
                  showCalendar(false);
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
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerClassName="gap-6 px-6 pb-2 pt-1">
        <Group title="Search by">
          <Choices
            options={module.noSemantic ? MATCH_TYPES.filter(({ value }) => value !== 'semantic') : MATCH_TYPES}
            value={draft.match}
            onChange={(match) => set({ match })}
          />
        </Group>
        <Group title="Network type">
          <Choices options={NETWORKS} value={draft.network} onChange={(network) => set({ network })} />
        </Group>
        <Group title="Creation date range">
          <DateRangePicker
            open={calendarOpen}
            onOpenChange={showCalendar}
            pending={pendingDay}
            onPendingChange={(day) => {
              setPendingDay(day);
              setDayMissing(false);
            }}
            value={draft.daterange}
            onChange={(daterange) => set({ daterange })}
          />
        </Group>
        {module.extraFilters.includes('threatType') && draft.section === 'all' ? (
          <Group title="Threat type">
            <Choices options={THREAT_TYPES} value={draft.threatType} onChange={(threatType) => set({ threatType })} />
          </Group>
        ) : null}
        {module.extraFilters.includes('platform') && draft.section === 'all' ? (
          <Group title="Platform">
            <Choices options={SOCIAL_PLATFORMS} value={draft.platform} onChange={(platform) => set({ platform })} />
          </Group>
        ) : null}
        {module.extraFilters.includes('exploit')
          ? EXPLOIT_CHOICES.map(({ key, title, options }) => (
              <Group key={key} title={title}>
                <Choices<string>
                  options={options}
                  value={draft.exploit[key] ?? ''}
                  onChange={(value) => setField(key, value)}
                />
              </Group>
            ))
          : null}
        {module.extraFilters.includes('exploit')
          ? EXPLOIT_LOOKUPS.map(({ key, title, placeholder, capitals }) => (
              <View key={key} onLayout={(event) => lookupPositions.current.set(key, event.nativeEvent.layout.y)}>
                <Group title={title}>
                  <LookupField
                    field={key}
                    label={title}
                    placeholder={placeholder}
                    capitals={capitals}
                    value={draft.exploit[key] ?? ''}
                    open={lookup === key}
                    onFocus={() => setLookup(key)}
                    onDone={() => setLookup(null)}
                    onChange={(value) => setField(key, value)}
                  />
                </Group>
              </View>
            ))
          : null}
        {module.extraFilters.includes('contentType') ? (
          <Group title="Content type">
            <Choices
              options={CONTENT_TYPES}
              value={draft.contentType}
              onChange={(contentType) => set({ contentType })}
            />
          </Group>
        ) : null}
        {module.extraFilters.includes('safe') ? (
          <Group title="Safe search">
            <Choices options={SAFE_SEARCH} value={draft.safe} onChange={(safe) => set({ safe })} />
          </Group>
        ) : null}
      </ScrollView>
    </Sheet>
  );
}
