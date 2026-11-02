import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  FadeIn,
  PhotoThumb,
  Screen,
  Stepper,
  StatusChip,
  Toast,
} from '@/components';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import type { MenuItem, TodayLog } from './api';
import { buildLogBatch, rowError, type LogEntry } from './dailyLogLogic';

type Row = { produced: number; sold: number } | null;

type DailyLogFormProps = {
  header: ReactNode;
  /** Active menu items, one row each. */
  items: MenuItem[];
  /** Today's saved logs; rows start from these. */
  existing: TodayLog[];
  onSave: (entries: LogEntry[]) => Promise<void>;
};

const MAX_COUNT = 100000;

function totalSold(log: Pick<TodayLog, 'sold' | 'picked_up'>): number {
  return log.sold + log.picked_up;
}

/**
 * One row per active menu item: a thumbnail, a status chip (Sisa n porsi / Habis / Belum diisi)
 * and two steppers. A row is either empty (both unset) or filled (both numbers).
 */
export function DailyLogForm({ header, items, existing, onSave }: DailyLogFormProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const saved = new Map(existing.map((l) => [l.menu_item_id, l]));
  const itemIds = items.map((item) => item.id).join(',');
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(
      items.map((item) => {
        const log = saved.get(item.id);
        return [item.id, log ? { produced: log.produced, sold: totalSold(log) } : null];
      }),
    ),
  );
  const [baseline, setBaseline] = useState(() => new Map(saved));
  const baselineRef = useRef(baseline);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Latest rows, updated synchronously so a Simpan tap right after typing never reads stale state.
  const rowsRef = useRef(rows);

  useEffect(() => {
    const nextRows = { ...rowsRef.current };
    const latestLogs = new Map(existing.map((log) => [log.menu_item_id, log]));
    for (const itemId of itemIds.split(',')) {
      const current = nextRows[itemId] ?? null;
      const previous = baselineRef.current.get(itemId);
      const latest = latestLogs.get(itemId);
      const hasLocalEdits =
        current !== null &&
        (!previous ||
          previous.produced !== current.produced ||
          totalSold(previous) !== current.sold);

      if (hasLocalEdits && current) {
        const previousManualSold = Math.max(0, current.sold - (previous?.picked_up ?? 0));
        nextRows[itemId] = {
          ...current,
          sold: previousManualSold + (latest?.picked_up ?? 0),
        };
      } else {
        nextRows[itemId] = latest
          ? { produced: latest.produced, sold: totalSold(latest) }
          : null;
      }
    }

    rowsRef.current = nextRows;
    setRows(nextRows);
    const nextBaseline = new Map(latestLogs);
    baselineRef.current = nextBaseline;
    setBaseline(nextBaseline);
  }, [existing, itemIds]);

  function set(itemId: string, patch: Partial<NonNullable<Row>>) {
    const next = { produced: 0, sold: 0, ...rowsRef.current[itemId], ...patch };
    const minimumSold = saved.get(itemId)?.picked_up ?? 0;
    // Keep confirmed pickups counted while clamping editable sales to production.
    rowsRef.current = {
      ...rowsRef.current,
      [itemId]: {
        ...next,
        sold: Math.max(minimumSold, Math.min(next.sold, Math.max(next.produced, minimumSold))),
      },
    };
    setRows(rowsRef.current);
    setToast(null);
  }

  const changed = items.filter((item) => {
    const row = rows[item.id];
    if (!row) return false;
    const base = baseline.get(item.id);
    return !base || base.produced !== row.produced || totalSold(base) !== row.sold;
  });
  const invalid = changed.some((item) => {
    const row = rows[item.id];
    return row
      ? rowError({ produced: String(row.produced), sold: String(row.sold) }) !== null
      : false;
  });

  async function save() {
    if (saving) return;
    // Check the latest values (not the last render) before anything is sent.
    const latest = rowsRef.current;
    const toSave = items.filter((item) => {
      const row = latest[item.id];
      if (!row) return false;
      const base = baseline.get(item.id);
      return !base || base.produced !== row.produced || totalSold(base) !== row.sold;
    });
    if (toSave.length === 0) return;
    const over = toSave.find((item) => {
      const row = latest[item.id];
      return row ? row.sold > row.produced : false;
    });
    if (over) {
      setError(t('dailyLog.errors.soldGtProduced'));
      return;
    }
    const batch = buildLogBatch(
      toSave.map((item) => ({
        menuItemId: item.id,
        produced: String(latest[item.id]?.produced ?? 0),
        sold: String(
          Math.max(
            0,
            (latest[item.id]?.sold ?? 0) - (baselineRef.current.get(item.id)?.picked_up ?? 0),
          ),
        ),
      })),
    );
    if (!batch.ok) {
      setError(t('dailyLog.errors.soldGtProduced'));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSave(batch.entries);
      const nextBaseline = new Map(baselineRef.current);
      for (const entry of batch.entries) {
        const pickedUp = nextBaseline.get(entry.menu_item_id)?.picked_up ?? 0;
        const leftover = Math.max(0, entry.produced - entry.sold - pickedUp);
        nextBaseline.set(entry.menu_item_id, { ...entry, picked_up: pickedUp, leftover });
      }
      baselineRef.current = nextBaseline;
      setBaseline(nextBaseline);
      setToast(t('dailyLog.saved', { count: batch.entries.length }));
    } catch (e) {
      setError(rpcErrorText(t, e));
    } finally {
      setSaving(false);
    }
  }

  const totalLeftover = items.reduce((sum, item) => {
    const row = rows[item.id];
    return row ? sum + Math.max(0, row.produced - row.sold) : sum;
  }, 0);

  const footer = (
    <View style={styles.dock}>
      <View style={styles.dockText}>
        <AppText
          variant="labelMd"
          color={changed.length > 0 ? 'urgency' : 'success'}
          testID="log-unsaved"
        >
          {changed.length > 0
            ? t('dailyLog.unsaved', { count: changed.length })
            : t('dailyLog.allSaved')}
        </AppText>
        <AppText variant="labelSm" color="textMuted">
          {t('dailyLog.totalLeftover', { count: totalLeftover })}
        </AppText>
        {error ? (
          <AppText variant="labelSm" color="danger" role="alert">
            {error}
          </AppText>
        ) : null}
      </View>
      <Button
        label={t('dailyLog.save')}
        onPress={() => void save()}
        loading={saving}
        disabled={changed.length === 0 || invalid}
        testID="log-save"
      />
    </View>
  );

  return (
    <Screen
      padded={false}
      safeTop={false}
      footer={footer}
      cap={theme.layout.tabletContentWidth}
      testID="daily-log"
    >
      {header}
      <View style={styles.body}>
        {toast ? <Toast message={toast} tone="success" onHide={() => setToast(null)} /> : null}
        {items.map((item, index) => {
          const row = rows[item.id] ?? null;
          const leftover = row
            ? Math.max(0, row.produced - row.sold)
            : 0;
          const err = row
            ? rowError({ produced: String(row.produced), sold: String(row.sold) })
            : null;
          return (
            <FadeIn key={item.id} index={index}>
              <Card testID={`log-row-${item.id}`}>
                <View style={styles.top}>
                  <PhotoThumb
                    variant="thumb"
                    path={item.photo_path}
                    label={item.name}
                    category={item.category}
                    style={styles.thumb}
                  />
                  <AppText variant="bodyStrong" style={styles.name} numberOfLines={2}>
                    {item.name}
                  </AppText>
                  {row === null ? (
                    <StatusChip label={t('dailyLog.chipEmpty')} tone="neutral" />
                  ) : leftover > 0 ? (
                    <StatusChip
                      label={t('dailyLog.chipLeftover', { count: leftover })}
                      tone="success"
                    />
                  ) : (
                    <StatusChip label={t('dailyLog.chipSoldOut')} tone="neutral" />
                  )}
                </View>
                <View style={styles.divider} />
                <View style={styles.steppers}>
                  <Stepper
                    fieldLabel={t('dailyLog.produced')}
                    label={t('dailyLog.producedFor', { item: item.name })}
                    value={row?.produced ?? 0}
                    min={0}
                    max={MAX_COUNT}
                    onChange={(produced) => set(item.id, { produced })}
                    testID={`log-produced-${item.id}`}
                  />
                  <Stepper
                    fieldLabel={t('dailyLog.sold')}
                    label={t('dailyLog.soldFor', { item: item.name })}
                    value={row?.sold ?? 0}
                    min={saved.get(item.id)?.picked_up ?? 0}
                    max={Math.max(saved.get(item.id)?.picked_up ?? 0, row?.produced ?? 0)}
                    onChange={(sold) => set(item.id, { sold })}
                    testID={`log-sold-${item.id}`}
                  />
                </View>
                {err ? (
                  <AppText variant="labelSm" color="danger" role="alert">
                    {t(err)}
                  </AppText>
                ) : null}
              </Card>
            </FadeIn>
          );
        })}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: { paddingHorizontal: t.layout.gutter, paddingVertical: t.spacing.lg, gap: t.spacing.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  thumb: { width: t.layout.thumbSm, height: t.layout.thumbSm },
  name: { flex: 1, minWidth: 0 },
  divider: { height: t.layout.hairline, backgroundColor: t.colors.borderInput, opacity: 0.25 },
  steppers: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  dock: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  dockText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
}));
