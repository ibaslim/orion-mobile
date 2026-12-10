import { useState } from 'react';
import { Pressable, Text, TextInput, View, type KeyboardTypeOptions } from 'react-native';

import { FieldError, fieldBoxClassName } from '@/components/ui/field';
import { Icon } from '@/components/ui/icon';
import { ICONS } from '@/constants/icons';
import {
  IOC_FIELDS,
  MAX_BUILDER_ROWS,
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

const KEYBOARDS: Partial<Record<IocField, KeyboardTypeOptions>> = {
  m_email: 'email-address',
  m_domain: 'url',
  m_subdomain: 'url',
  m_cookie: 'url',
  m_ip: 'decimal-pad',
  m_creditcard: 'number-pad',
  m_fullbin: 'number-pad',
  m_phone: 'phone-pad',
};

/** And / Or between a row and the one above, as a small two-part switch on the joining line. */
function Joiner({ value, onChange }: { value: IocOperator; onChange: (value: IocOperator) => void }) {
  return (
    <View className="flex-row items-center gap-3">
      <View accessibilityRole="radiogroup" accessibilityLabel="Join to the field above" className="flex-row rounded-lg bg-surface-muted p-0.5">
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
  onChange,
  onRemove,
}: {
  row: IocBuilderRow;
  first: boolean;
  removable: boolean;
  showError: boolean;
  onChange: (row: IocBuilderRow) => void;
  onRemove: () => void;
}) {
  const [picking, setPicking] = useState(false);
  const [focused, setFocused] = useState(false);
  const error = showError ? rowError(row) : undefined;

  return (
    <View className="gap-2">
      {first ? null : <Joiner value={row.operator} onChange={(operator) => onChange({ ...row, operator })} />}
      <View className="flex-row items-center gap-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Field: ${fieldLabel(row.field)}`}
          accessibilityHint="Choose the field to match"
          accessibilityState={{ expanded: picking }}
          onPress={() => setPicking((open) => !open)}
          className={`h-12 w-32 flex-row items-center justify-between gap-1 rounded-xl border px-3 ${picking ? 'border-primary bg-field' : 'border-field-border bg-field'}`}>
          <Text numberOfLines={1} className="flex-1 text-sm font-medium text-content">
            {fieldLabel(row.field)}
          </Text>
          <Icon icon={ICONS.chevronDown} size={18} tone="muted" />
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
            <Icon icon={ICONS.trash} size={20} tone="muted" />
          </Pressable>
        ) : null}
      </View>

      {picking ? (
        <View accessibilityRole="radiogroup" accessibilityLabel="Field" className="flex-row flex-wrap gap-2 rounded-xl bg-surface-muted p-2">
          {IOC_FIELDS.map((option) => {
            const on = option.tag === row.field;
            return (
              <Pressable
                key={option.tag}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => {
                  onChange({ ...row, field: option.tag });
                  setPicking(false);
                }}
                className={`h-8 justify-center rounded-lg border px-3 ${on ? 'border-primary bg-surface' : 'border-transparent bg-surface active:bg-page'}`}>
                <Text className={`text-[13px] font-medium ${on ? 'text-sky-700 dark:text-sky-400' : 'text-content'}`}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {error ? <FieldError message={error} /> : null}
    </View>
  );
}

/**
 * The web app's IOC Advanced Filter Builder: up to eight rows of field and value, each joined to the
 * row above by And or Or. Values are checked per field (a domain, an email, an IP address…) once
 * "Show results" has been tried.
 */
export function IocQueryBuilder({
  rows,
  onChange,
  showErrors,
}: {
  rows: IocBuilderRow[];
  onChange: (rows: IocBuilderRow[]) => void;
  showErrors: boolean;
}) {
  const update = (index: number, row: IocBuilderRow) => onChange(rows.map((item, at) => (at === index ? row : item)));

  return (
    <View className="gap-4">
      {rows.map((row, index) => (
        <Row
          key={row.id}
          row={row}
          first={index === 0}
          removable={rows.length > 1}
          showError={showErrors}
          onChange={(next) => update(index, next)}
          onRemove={() => onChange(rows.filter((item) => item.id !== row.id))}
        />
      ))}
      {rows.length < MAX_BUILDER_ROWS ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange([...rows, newBuilderRow()])}
          className="h-10 flex-row items-center gap-1.5 self-start rounded-lg px-1 active:bg-surface-muted">
          <Icon icon={ICONS.add} size={18} tone="primary" />
          <Text className="text-sm font-semibold text-sky-700 dark:text-sky-400">Add field</Text>
        </Pressable>
      ) : (
        <Text className="text-[13px] text-content-muted">Up to {MAX_BUILDER_ROWS} fields</Text>
      )}
    </View>
  );
}
