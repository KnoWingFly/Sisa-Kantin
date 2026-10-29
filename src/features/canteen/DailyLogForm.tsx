import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ReactNode } from 'react';
import { TextInput, View, type TextInputInstance } from 'react-native';

import { AppText, Button, Card, Icon, PhotoThumb, PressableScale, Screen } from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import type { MenuItem, TodayLog } from './api';
import {
  buildLogBatch,
  digitsOnly,
  leftoverOf,
  type LogEntry,
  type LogRowErrorKey,
  type LogRowInput,
} from './dailyLogLogic';

type Fields = { produced: string; sold: string };
const EMPTY_FIELDS: Fields = { produced: '', sold: '' };

function fieldsFrom(existing: TodayLog[]): Record<string, Fields> {
  return Object.fromEntries(
    existing.map((log) => [
      log.menu_item_id,
      { produced: String(log.produced), sold: String(log.sold) },
    ]),
  );
}

type DailyLogFormProps = {
  items: MenuItem[];
  existing: TodayLog[];
  onSave: (entries: LogEntry[]) => Promise<unknown>;
  /** Screen header shown above the rows (the form owns the Screen for its sticky Save bar). */
  header?: ReactNode;
};

/**
 * Compact rows (thumbnail, produced and sold with -/+ and typing, live leftover chip) and a
 * sticky Save bar with the number of unsaved rows. "Next" on the keyboard walks produced ->
 * sold -> next item, and the last field saves.
 */
export function DailyLogForm({ items, existing, onSave, header }: DailyLogFormProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  // Values are keyed by menu item id, never by position: the menu can change (items added or
  // switched off in the Menu tab) while this tab stays mounted.
  const [initial, setInitial] = useState<Record<string, Fields>>(() => fieldsFrom(existing));
  const [values, setValues] = useState<Record<string, Fields>>(initial);
  const rows: LogRowInput[] = items.map((item) => ({
    menuItemId: item.id,
    ...(values[item.id] ?? EMPTY_FIELDS),
  }));
  const unsaved = rows.filter((row) => {
    const before = initial[row.menuItemId] ?? EMPTY_FIELDS;
    return row.produced !== before.produced || row.sold !== before.sold;
  }).length;
  const [errors, setErrors] = useState<Record<string, LogRowErrorKey>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const inputs = useRef<(TextInputInstance | null)[]>([]);

  function update(menuItemId: string, field: 'produced' | 'sold', text: string) {
    setSavedCount(null);
    setValues((prev) => ({
      ...prev,
      [menuItemId]: { ...(prev[menuItemId] ?? EMPTY_FIELDS), [field]: digitsOnly(text) },
    }));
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
      setInitial(values);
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
    <Screen
      width="form"
      footer={
        <View style={styles.bar}>
          {saveError ? (
            <AppText color="danger" role="alert" testID="log-save-error">
              {saveError}
            </AppText>
          ) : null}
          {savedCount !== null ? (
            <AppText color="success" role="status" testID="log-saved">
              {t('dailyLog.saved', { count: savedCount })}
            </AppText>
          ) : null}
          <View style={styles.barRow}>
            <AppText variant="caption" color="textMuted" style={styles.flex} testID="log-unsaved">
              {unsaved > 0 ? t('dailyLog.unsaved', { count: unsaved }) : t('dailyLog.allSaved')}
            </AppText>
            <Button
              label={t('dailyLog.save')}
              icon="check"
              onPress={() => void save()}
              loading={saving}
              testID="log-save"
            />
          </View>
        </View>
      }
    >
      {header}
      <Card padding="none" style={styles.list}>
        {items.map((item, index) => {
          const row = rows[index] ?? { menuItemId: item.id, ...EMPTY_FIELDS };
          const leftover = leftoverOf(row.produced, row.sold);
          const error = errors[item.id];
          return (
            <View
              key={item.id}
              style={[styles.row, index > 0 ? styles.divider : null]}
              testID={`log-row-${item.id}`}
            >
              <View style={styles.rowHead}>
                <PhotoThumb
                  path={item.photo_path}
                  label={item.name}
                  category={item.category}
                  variant="thumb"
                />
                <AppText
                  variant="bodyStrong"
                  numberOfLines={2}
                  style={styles.flex}
                  nativeID={`log-name-${item.id}`}
                >
                  {item.name}
                </AppText>
                <View
                  style={[styles.chip, leftover !== null && leftover > 0 ? styles.chipLeft : null]}
                >
                  <AppText variant="micro" color="textMuted">
                    {t('dailyLog.leftover')}
                  </AppText>
                  <AppText
                    variant="title3"
                    color={leftover !== null && leftover > 0 ? 'accent' : 'textMuted'}
                    testID={`log-leftover-${item.id}`}
                    accessibilityLabel={
                      leftover === null
                        ? t('dailyLog.leftoverPendingFor', { item: item.name })
                        : t('dailyLog.leftoverFor', { item: item.name, value: leftover })
                    }
                  >
                    {leftover ?? '–'}
                  </AppText>
                </View>
              </View>
              <View style={styles.fields}>
                <NumberField
                  ref={(el) => {
                    inputs.current[index * 2] = el;
                  }}
                  label={t('dailyLog.produced')}
                  a11yLabel={t('dailyLog.producedFor', { item: item.name })}
                  value={row.produced}
                  onChangeText={(text) => update(item.id, 'produced', text)}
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
                  onChangeText={(text) => update(item.id, 'sold', text)}
                  onSubmitEditing={() => focusNext(index * 2 + 1)}
                  last={index === items.length - 1}
                  testID={`log-sold-${item.id}`}
                />
              </View>
              {error ? (
                <AppText variant="caption" color="danger" role="alert">
                  {t(error)}
                </AppText>
              ) : null}
              {leftover !== null && leftover > 0 && savedCount !== null ? (
                <Button
                  label={t('dailyLog.listLeftover', { count: leftover })}
                  icon="store"
                  variant="ghost"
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
      </Card>
    </Screen>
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
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const current = value === '' ? 0 : Number(value);
  const step = (delta: number) => onChangeText(String(Math.max(0, current + delta)));
  return (
    <View style={styles.field}>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
      <View style={styles.stepper}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('common.decrease', { label: a11yLabel })}
          disabled={current <= 0}
          onPress={() => step(-1)}
          style={[styles.stepButton, current <= 0 ? styles.stepOff : null]}
          testID={`${testID}-dec`}
        >
          <Icon name="minus" color="primary" size="lg" />
        </PressableScale>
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
          placeholder="0"
          placeholderTextColor={theme.colors.textMuted}
          accessibilityLabel={a11yLabel}
          style={styles.input}
          testID={testID}
        />
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel={t('common.increase', { label: a11yLabel })}
          onPress={() => step(1)}
          style={styles.stepButton}
          testID={`${testID}-inc`}
        >
          <Icon name="plus" color="primary" size="lg" />
        </PressableScale>
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  list: { gap: 0 },
  row: { gap: t.spacing.sm, padding: t.spacing.md },
  divider: { borderTopWidth: t.layout.hairline, borderTopColor: t.colors.border },
  rowHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  chip: {
    alignItems: 'center',
    minWidth: t.layout.thumbSize,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surfaceAlt,
  },
  chipLeft: { backgroundColor: t.colors.accentSoft },
  fields: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  field: { flexGrow: 1, flexBasis: t.layout.statTileMin, gap: t.spacing.xs },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  stepButton: {
    width: t.layout.minTouchTarget,
    height: t.layout.minTouchTarget,
    borderRadius: t.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  stepOff: { opacity: t.opacity.faint },
  input: {
    ...t.type.title3,
    flex: 1,
    minWidth: 0,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.sm,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.borderStrong,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    color: t.colors.text,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  bar: { gap: t.spacing.sm },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
}));
