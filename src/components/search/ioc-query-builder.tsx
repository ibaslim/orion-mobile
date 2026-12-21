import { useState } from 'react';
import { Platform, Pressable, View, type KeyboardTypeOptions } from 'react-native';
import Animated from 'react-native-reanimated';

import { copy } from '@/components/report/report-parts';
import { FieldError, fieldBoxClassName } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { Text, TextInput } from '@/components/ui/text';
import { ICONS } from '@/constants/icons';
import { DROPDOWN_IN } from '@/constants/motion';
import {
  IOC_FIELDS,
  MAX_BUILDER_ROWS,
  buildIocQuery,
  fieldLabel,
  newBuilderRow,
  rowError,
  type IocBuilderRow,
  type IocField,
  type IocOperator,
} from '@/utils/ioc-builder';

const PLACEHOLDERS: Partial<Record<IocField, string>> = {
  m_domain: 'example.com',
  m_subdomain: 'mail.example.com',
  m_cookie: 'example.com',
  m_email: 'jon@example.com',
  m_ip: '192.168.0.1',
  m_creditcard: 'BIN or card number',
  m_fullbin: 'Card number',
  m_phone: '+14155550100',
};

/**
 * Digits first, with punctuation. Number pads can't be used: a row can hold several values joined
 * by `&&` / `||`, which they can't type, and Android's decimal pad takes a single decimal point (or
 * a comma), so an IP address couldn't be typed at all. Android has no digits-and-punctuation
 * keyboard, so it gets the full one.
 */
const NUMBERS_AND_SYMBOLS: KeyboardTypeOptions = Platform.OS === 'ios' ? 'numbers-and-punctuation' : 'default';

const KEYBOARDS: Partial<Record<IocField, KeyboardTypeOptions>> = {
  m_email: 'email-address',
  m_domain: 'url',
  m_subdomain: 'url',
  m_cookie: 'url',
  m_ip: NUMBERS_AND_SYMBOLS,
  m_creditcard: NUMBERS_AND_SYMBOLS,
  m_fullbin: NUMBERS_AND_SYMBOLS,
  m_phone: NUMBERS_AND_SYMBOLS,
};

/** And / Or between a row and the one above, as a small two-part switch on the joining line. */
function Joiner({ value, onChange }: { value: IocOperator; onChange: (value: IocOperator) => void }) {
  return (
    <View className="flex-row items-center gap-3">
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Join to the field above"
        className="flex-row rounded-lg bg-surface-muted p-0.5">
        {(['&&', '||'] as const).map((operator) => {
          const on = operator === value;
          return (
            <Pressable
              key={operator}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              onPress={() => onChange(operator)}
              className={`h-7 min-w-12 items-center justify-center rounded-md border px-3 ${on ? 'border-border bg-surface' : 'border-transparent'}`}>
              <Text className={`text-[13px] ${on ? 'font-semibold text-content' : 'font-medium text-content-muted'}`}>
                {operator === '&&' ? 'And' : 'Or'}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View className="h-px flex-1 bg-border" />
    </View>
  );
}

function Row({
  row,
  first,
  removable,
  showError,
  picking,
  onPickingChange,
  onChange,
  onRemove,
  onPosition,
}: {
  row: IocBuilderRow;
  first: boolean;
  removable: boolean;
  showError: boolean;
  /** The field list is open. */
  picking: boolean;
  onPickingChange: (picking: boolean) => void;
  onChange: (row: IocBuilderRow) => void;
  onRemove: () => void;
  /** Where the row sits in the builder, so an invalid one can be scrolled to. */
  onPosition: (y: number) => void;
}) {
  const [focused, setFocused] = useState(false);
  const error = showError ? rowError(row) : undefined;

  return (
    <View className="gap-2" onLayout={(event) => onPosition(event.nativeEvent.layout.y)}>
      {first ? null : <Joiner value={row.operator} onChange={(operator) => onChange({ ...row, operator })} />}
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Field: ${fieldLabel(row.field)}`}
          accessibilityHint="Choose the field to match"
          accessibilityState={{ expanded: picking }}
          onPress={() => onPickingChange(!picking)}
          className="h-12 w-32 flex-row items-center justify-between gap-1 rounded-xl border border-field-border bg-field px-3">
          <Text numberOfLines={1} className="flex-1 text-sm font-medium text-content">
            {fieldLabel(row.field)}
          </Text>
          <View style={picking ? { transform: [{ rotate: '180deg' }] } : undefined}>
            <Icon icon={ICONS.chevronDown} size={18} tone="muted" />
          </View>
        </Pressable>
        <View className={`flex-1 ${fieldBoxClassName({ focused, error })}`}>
          <TextInput
            value={row.value}
            onChangeText={(value) => onChange({ ...row, value })}
            placeholder={PLACEHOLDERS[row.field] ?? 'Value'}
            accessibilityLabel={`${fieldLabel(row.field)} value`}
            accessibilityHint={error}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType={KEYBOARDS[row.field] ?? 'default'}
            placeholderTextColorClassName="accent-content-muted"
            cursorColorClassName="accent-primary"
            selectionColorClassName="accent-primary"
            className="min-h-12 flex-1 px-0 text-base text-content"
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          />
        </View>
        {removable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remove ${fieldLabel(row.field)} field`}
            hitSlop={8}
            onPress={onRemove}
            className="size-10 items-center justify-center rounded-lg active:bg-surface-muted">
            <Icon icon={ICONS.trash} size={18} tone="muted" />
          </Pressable>
        ) : null}
      </View>

      {picking ? (
        <Animated.View
          entering={DROPDOWN_IN}
          accessibilityRole="radiogroup"
          accessibilityLabel="Field"
          className="flex-row flex-wrap gap-2 rounded-xl bg-surface-muted p-2">
          {IOC_FIELDS.map((option) => {
            const on = option.tag === row.field;
            return (
              <Pressable
                key={option.tag}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  onChange({ ...row, field: option.tag });
                  onPickingChange(false);
                }}
                className={`h-8 justify-center rounded border px-3 ${on ? 'border-primary bg-surface' : 'border-transparent bg-surface active:bg-page'}`}>
                <Text className={`text-[13px] font-medium ${on ? 'text-sky-700 dark:text-sky-400' : 'text-content'}`}>
                  {option.label}
                </Text>
              </Pressable>
            );
          })}
        </Animated.View>
      ) : null}

      {error ? <FieldError message={error} /> : null}
    </View>
  );
}

/**
 * The web app's IOC Advanced Filter Builder: up to eight rows of field and value, each joined to the
 * row above by And or Or. Values are checked per field (a domain, an email, an IP address…) once
 * "Show results" has been tried. Under the rows, the query they build is shown as it will be sent.
 */
export function IocQueryBuilder({
  rows,
  onChange,
  showErrors,
  openRow,
  onOpenRowChange,
  onRowPosition,
}: {
  rows: IocBuilderRow[];
  onChange: (rows: IocBuilderRow[]) => void;
  showErrors: boolean;
  /** The id of the row whose field list is open, if any. */
  openRow: string | null;
  onOpenRowChange: (id: string | null) => void;
  onRowPosition: (id: string, y: number) => void;
}) {
  const update = (index: number, row: IocBuilderRow) => onChange(rows.map((item, at) => (at === index ? row : item)));
  /** What "Show results" will search, in the field syntax sent to the server. */
  const query = buildIocQuery(rows);

  return (
    <View className="gap-4">
      {rows.map((row, index) => (
        <Row
          key={row.id}
          row={row}
          first={index === 0}
          removable={rows.length > 1}
          showError={showErrors}
          picking={openRow === row.id}
          onPickingChange={(picking) => onOpenRowChange(picking ? row.id : null)}
          onPosition={(y) => onRowPosition(row.id, y)}
          onChange={(next) => update(index, next)}
          onRemove={() => onChange(rows.filter((item) => item.id !== row.id))}
        />
      ))}
      {rows.length < MAX_BUILDER_ROWS ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange([...rows, newBuilderRow()])}
          className="h-10 flex-row items-center gap-1.5 self-start rounded-lg px-1 active:bg-surface-muted">
          <Icon icon={ICONS.add} size={18} tone="muted" />
          <Text className="text-sm font-medium text-content">Add field</Text>
        </Pressable>
      ) : (
        <Text className="text-[13px] text-content-muted">Up to {MAX_BUILDER_ROWS} fields</Text>
      )}
      {query ? (
        // Tap to copy, not selectable text: inside the sheet a long-press selection can't be dismissed.
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Searches for ${query}`}
          accessibilityHint="Copies the query"
          onPress={() => copy(query, 'Query')}
          className="gap-1 rounded-lg bg-surface-muted px-3 py-3 active:opacity-70">
          <Text className="text-[13px] text-content-muted">Searches for</Text>
          <Text className="font-mono text-[13px] leading-5 text-content">{query}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
