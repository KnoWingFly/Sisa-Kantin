import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, TextInput, View, type TextInputInstance } from 'react-native';

import { Button } from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { colors, layout, radius, spacing, typography } from '@/theme';

import type { MenuItem, TodayLog } from './api';
import {
  buildLogBatch,
  digitsOnly,
  leftoverOf,
  type LogEntry,
  type LogRowErrorKey,
  type LogRowInput,
} from './dailyLogLogic';

type DailyLogFormProps = {
  items: MenuItem[];
  existing: TodayLog[];
  onSave: (entries: LogEntry[]) => Promise<unknown>;
};

/**
 * Two numeric fields per item; "next" on the keyboard walks produced -> sold ->
 * next item, and the last field saves. Leftover updates as you type.
 */
export function DailyLogForm({ items, existing, onSave }: DailyLogFormProps) {
  const { t } = useTranslation();
  const [rows, setRows] = useState<LogRowInput[]>(() =>
    items.map((item) => {
      const log = existing.find((l) => l.menu_item_id === item.id);
      return {
        menuItemId: item.id,
        produced: log ? String(log.produced) : '',
        sold: log ? String(log.sold) : '',
      };
    }),
  );
  const [errors, setErrors] = useState<Record<string, LogRowErrorKey>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const inputs = useRef<(TextInputInstance | null)[]>([]);

  function update(index: number, field: 'produced' | 'sold', text: string) {
    setSavedCount(null);
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: digitsOnly(text) } : r)));
  }

  async function save() {
    if (saving) return;
    setSaveError(null);
    setSavedCount(null);
    const batch = buildLogBatch(rows);
    if (!batch.ok) {
      setErrors(batch.errors);
      return;
    }
    setErrors({});
    if (batch.entries.length === 0) {
      setSaveError(t('dailyLog.errors.nothingToSave'));
      return;
    }
    setSaving(true);
    try {
      await onSave(batch.entries);
      setSavedCount(batch.entries.length);
    } catch (error) {
      setSaveError(rpcErrorText(t, error));
    } finally {
      setSaving(false);
    }
  }

  const fieldCount = rows.length * 2;
  const focusNext = (fieldIndex: number) => {
    if (fieldIndex + 1 < fieldCount) inputs.current[fieldIndex + 1]?.focus();
    else void save();
  };

  return (
    <View style={styles.form}>
      {items.map((item, index) => {
        const row = rows[index] ?? { menuItemId: item.id, produced: '', sold: '' };
        const leftover = leftoverOf(row.produced, row.sold);
        const error = errors[item.id];
        return (
          <View key={item.id} style={styles.row} testID={`log-row-${item.id}`}>
            <Text style={styles.name} nativeID={`log-name-${item.id}`}>
              {item.name}
            </Text>
            <View style={styles.fields}>
              <NumberField
                ref={(el) => {
                  inputs.current[index * 2] = el;
                }}
                label={t('dailyLog.produced')}
                a11yLabel={t('dailyLog.producedFor', { item: item.name })}
                value={row.produced}
                onChangeText={(text) => update(index, 'produced', text)}
                onSubmitEditing={() => focusNext(index * 2)}
                testID={`log-produced-${item.id}`}
              />
              <NumberField
                ref={(el) => {
                  inputs.current[index * 2 + 1] = el;
                }}
                label={t('dailyLog.sold')}
                a11yLabel={t('dailyLog.soldFor', { item: item.name })}
                value={row.sold}
                onChangeText={(text) => update(index, 'sold', text)}
                onSubmitEditing={() => focusNext(index * 2 + 1)}
                last={index === items.length - 1}
                testID={`log-sold-${item.id}`}
              />
              <View style={styles.leftover}>
                <Text style={styles.fieldLabel}>{t('dailyLog.leftover')}</Text>
                <Text
                  style={styles.leftoverValue}
                  testID={`log-leftover-${item.id}`}
                  accessibilityLabel={
                    leftover === null
                      ? t('dailyLog.leftoverPendingFor', { item: item.name })
                      : t('dailyLog.leftoverFor', { item: item.name, value: leftover })
                  }
                >
                  {leftover ?? '–'}
                </Text>
              </View>
            </View>
            {error ? (
              <Text style={styles.error} role="alert">
                {t(error)}
              </Text>
            ) : null}
            {leftover !== null && leftover > 0 && savedCount !== null ? (
              <Button
                label={t('dailyLog.listLeftover', { count: leftover })}
                variant="link"
                onPress={() =>
                  router.push({
                    pathname: '/canteen/listing/new',
                    params: { menuItemId: item.id, quantity: String(leftover) },
                  })
                }
              />
            ) : null}
          </View>
        );
      })}

      {saveError ? (
        <Text style={styles.error} role="alert" testID="log-save-error">
          {saveError}
        </Text>
      ) : null}
      {savedCount !== null ? (
        <Text style={styles.success} role="status" testID="log-saved">
          {t('dailyLog.saved', { count: savedCount })}
        </Text>
      ) : null}
      <Button
        label={t('dailyLog.save')}
        onPress={() => void save()}
        loading={saving}
        testID="log-save"
      />
    </View>
  );
}

type NumberFieldProps = {
  label: string;
  a11yLabel: string;
  value: string;
  onChangeText: (text: string) => void;
  onSubmitEditing: () => void;
  last?: boolean;
  testID: string;
  ref: (el: TextInputInstance | null) => void;
};

function NumberField({
  label,
  a11yLabel,
  value,
  onChangeText,
  onSubmitEditing,
  last = false,
  testID,
  ref,
}: NumberFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        ref={ref}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
        keyboardType="number-pad"
        inputMode="numeric"
        returnKeyType={last ? 'done' : 'next'}
        submitBehavior={last ? 'blurAndSubmit' : 'submit'}
        selectTextOnFocus
        maxLength={6}
        accessibilityLabel={a11yLabel}
        style={styles.input}
        testID={testID}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  row: {
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  name: { ...typography.label, color: colors.text },
  fields: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-end' },
  field: { flex: 1, gap: 2 },
  fieldLabel: { ...typography.caption, color: colors.textMuted },
  input: {
    ...typography.heading,
    minHeight: layout.minTouchTarget,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    color: colors.text,
    textAlign: 'center',
  },
  leftover: { width: 72, alignItems: 'center', gap: 2 },
  leftoverValue: { ...typography.title, color: colors.accent, minHeight: layout.minTouchTarget },
  error: { ...typography.body, color: colors.danger },
  success: { ...typography.body, color: colors.success },
});
