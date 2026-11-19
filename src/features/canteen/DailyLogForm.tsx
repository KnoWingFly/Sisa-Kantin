import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import {
  AppText,
  Button,
  Card,
  Chip,
  easeOut,
  FadeRise,
  Icon,
  PhotoThumb,
  PopOnChange,
  PressableScale,
  ResponsiveGrid,
  Screen,
  Stepper,
  Toast,
  useMotionEnabled,
} from '@/components';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import type { MenuItem, TodayLog } from './api';
import { buildLogBatch, rowError, type LogEntry } from './dailyLogLogic';

type Row = { produced: number; sold: number } | null;
type Filter = 'all' | 'leftover' | 'soldout' | 'empty';

type DailyLogFormProps = {
  header: ReactNode;
  /** Active menu items, one row each. */
  items: MenuItem[];
  /** Today's saved logs; rows start from these. */
  existing: TodayLog[];
  onSave: (entries: LogEntry[]) => Promise<void>;
  /** Opens the bulk-offer screen for saved leftovers (shown in the summary card). */
  onOpenBulk?: () => void;
};

const MAX_COUNT = 100000;

function totalSold(log: Pick<TodayLog, 'sold' | 'picked_up'>): number {
  return log.sold + log.picked_up;
}

/**
 * Direction A "Meja Catat" (DESIGN.md section 11, screen 08): a progress-first summary card, one
 * calm row per active menu with the leftover as the row hero, compact steppers and a dock that
 * only asks for a save when something changed. No decorative left-edge accents.
 */
export function DailyLogForm({ header, items, existing, onSave, onOpenBulk }: DailyLogFormProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const { breakpoint, width } = useBreakpoint();
  const wide = breakpoint !== 'phone';
  // Small phones stack the offer button and the save dock instead of squeezing their copy.
  const narrow = width < 360;
  const [filter, setFilter] = useState<Filter>('all');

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
        nextRows[itemId] = latest ? { produced: latest.produced, sold: totalSold(latest) } : null;
      }
    }

    rowsRef.current = nextRows;
    setRows(nextRows);
    const nextBaseline = new Map(latestLogs);
    baselineRef.current = nextBaseline;
    setBaseline(nextBaseline);
  }, [existing, itemIds]);

  function set(itemId: string, patch: Partial<NonNullable<Row>>) {
    const raw = { produced: 0, sold: 0, ...rowsRef.current[itemId], ...patch };
    const minimumSold = saved.get(itemId)?.picked_up ?? 0;
    // Keep confirmed pickups counted while clamping editable sales to production.
    const nextValue = {
      ...raw,
      sold: Math.max(minimumSold, Math.min(raw.sold, Math.max(raw.produced, minimumSold))),
    };
    // A brand-new row stays empty until something was actually produced.
    const blank =
      nextValue.produced === 0 && nextValue.sold === 0 && !baselineRef.current.has(itemId);
    rowsRef.current = {
      ...rowsRef.current,
      [itemId]: blank ? null : nextValue,
    };
    setRows(rowsRef.current);
    setToast(null);
    setError(null);
  }

  function isDirty(itemId: string): boolean {
    const row = rows[itemId];
    if (!row) return false;
    const base = baseline.get(itemId);
    return !base || base.produced !== row.produced || totalSold(base) !== row.sold;
  }

  const changed = items.filter((item) => isDirty(item.id));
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

  let totalProduced = 0;
  let totalSoldCount = 0;
  let filled = 0;
  let totalPickedUp = 0;
  for (const item of items) {
    const row = rows[item.id];
    totalPickedUp += saved.get(item.id)?.picked_up ?? 0;
    if (!row) continue;
    filled += 1;
    totalProduced += row.produced;
    totalSoldCount += row.sold;
  }
  const totalLeftover = items.reduce((sum, item) => {
    const row = rows[item.id];
    return row ? sum + Math.max(0, row.produced - row.sold) : sum;
  }, 0);
  const percent = items.length > 0 ? Math.round((filled / items.length) * 100) : 0;

  const counts: Record<Filter, number> = {
    all: items.length,
    leftover: 0,
    soldout: 0,
    empty: 0,
  };
  for (const item of items) {
    const row = rows[item.id];
    if (!row) {
      counts.empty += 1;
    } else if (row.produced - row.sold > 0) {
      counts.leftover += 1;
    } else {
      counts.soldout += 1;
    }
  }

  const filteredItems = items.filter((item) => {
    if (filter === 'all') return true;
    const row = rows[item.id] ?? null;
    if (filter === 'empty') return row === null;
    if (!row) return false;
    return filter === 'leftover' ? row.produced - row.sold > 0 : row.produced - row.sold <= 0;
  });

  // Bulk offers read saved logs, so the strip only counts today's stored leftovers.
  const activeIds = new Set(items.map((item) => item.id));
  const bulkLogs = existing.filter((log) => activeIds.has(log.menu_item_id) && log.leftover > 0);
  const bulkPortions = bulkLogs.reduce((sum, log) => sum + log.leftover, 0);

  const footer = (
    <View style={[styles.dock, narrow ? styles.dockStack : null]}>
      <View style={[styles.dockText, narrow ? null : styles.dockTextFlex]}>
        <View style={styles.dockStatus}>
          <View
            style={[
              styles.statusDot,
              changed.length > 0
                ? invalid
                  ? styles.statusDotInvalid
                  : styles.statusDotDirty
                : null,
            ]}
          />
          <AppText
            variant="labelMd"
            color={changed.length > 0 ? (invalid ? 'danger' : 'urgency') : 'success'}
            testID="log-unsaved"
          >
            {changed.length > 0
              ? t('dailyLog.unsaved', { count: changed.length })
              : t('dailyLog.allSaved')}
          </AppText>
        </View>
        <AppText variant="labelSm" color="textMuted" numberOfLines={2}>
          {t('dailyLog.dockSub', {
            leftover: totalLeftover,
            filled,
            total: items.length,
          })}
        </AppText>
        {error ? (
          <AppText variant="labelSm" color="danger" role="alert" testID="log-save-error">
            {error}
          </AppText>
        ) : null}
      </View>
      <Button
        label={t('dailyLog.save')}
        icon="save"
        onPress={() => void save()}
        loading={saving}
        disabled={changed.length === 0}
        block={narrow}
        testID="log-save"
      />
    </View>
  );

  return (
    <Screen
      padded={false}
      safeTop={false}
      footer={footer}
      cap={theme.layout.dailyLogWidth}
      testID="daily-log"
    >
      {header}
      <View style={styles.body}>
        {toast ? (
          <Toast message={toast} tone="success" onHide={() => setToast(null)} testID="log-saved" />
        ) : null}

        <FadeRise>
          <LinearGradient
            colors={[theme.colors.heroFrom, theme.colors.heroTo]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.hero, wide ? styles.heroWide : null]}
          >
            <View style={[styles.heroTop, wide ? styles.heroTopWide : null]}>
              <View style={styles.heroMain}>
                <View style={styles.kickerRow}>
                  <Icon name="circle-dot" size="xs" color="onHeroMuted" />
                  <AppText variant="captionXs" color="onHeroMuted" style={styles.kicker}>
                    {t('dailyLog.heroKicker')}
                  </AppText>
                </View>
                <PopOnChange trigger={totalLeftover} from={theme.motion.pulseScale}>
                  <View style={styles.heroNumberRow}>
                    <AppText
                      variant="metricXl"
                      color="onHero"
                      style={styles.tabular}
                      testID="log-total-leftover"
                    >
                      {totalLeftover}
                    </AppText>
                    <AppText variant="titleMd" color="onHeroMuted">
                      {t('dailyLog.portion')}
                    </AppText>
                  </View>
                </PopOnChange>
                <AppText variant="labelSm" color="onHeroMuted">
                  {t('dailyLog.heroSub', { count: totalProduced })}
                </AppText>
                <ProgressRail
                  filled={filled}
                  total={items.length}
                  percent={percent}
                  label={t('dailyLog.progressLabel', { filled, total: items.length })}
                  a11yLabel={t('dailyLog.progressA11y', {
                    filled,
                    total: items.length,
                    percent,
                  })}
                />
              </View>

              <View style={[styles.stats, wide ? styles.statsWide : null]}>
                <HeroStat label={t('dailyLog.produced')} value={totalProduced} wide={wide} />
                <HeroStat label={t('dailyLog.sold')} value={totalSoldCount} wide={wide} />
                <HeroStat label={t('dailyLog.pickedLabel')} value={totalPickedUp} alt wide={wide} />
              </View>
            </View>

            {bulkPortions > 0 && onOpenBulk ? (
              <View style={[styles.offer, narrow ? styles.offerStack : null]}>
                <View style={[styles.offerLead, narrow ? null : styles.offerLeadFlex]}>
                  <View style={styles.offerIcon}>
                    <Icon name="zap" size="sm" color="onHero" />
                  </View>
                  <View style={styles.offerCopy}>
                    <AppText variant="labelMd" color="onHero" numberOfLines={2}>
                      {t('dailyLog.bulkReady', { count: bulkPortions })}
                    </AppText>
                    <AppText variant="captionXs" color="onHeroMuted" numberOfLines={1}>
                      {t('dailyLog.bulkFrom', { count: bulkLogs.length })}
                    </AppText>
                  </View>
                </View>
                <PressableScale
                  accessibilityRole="button"
                  accessibilityLabel={t('dailyLog.bulkHint', { count: bulkLogs.length })}
                  hitSlop={4}
                  onPress={onOpenBulk}
                  testID="log-bulk-offers"
                  style={[styles.offerButton, narrow ? styles.offerButtonStack : null]}
                >
                  <AppText variant="labelMd" color="navy">
                    {t('dailyLog.bulkActionShort')}
                  </AppText>
                  <Icon name="arrow-right" size="xs" color="navy" />
                </PressableScale>
              </View>
            ) : null}
          </LinearGradient>
        </FadeRise>

        <View style={styles.section}>
          <View style={styles.sectionHead}>
            <AppText variant="titleMd" style={styles.flex}>
              {t('dailyLog.sectionTitle')}
            </AppText>
            <AppText variant="labelSm" color="textMuted">
              {t('dailyLog.sectionNote', { filled, total: items.length })}
            </AppText>
          </View>

          <View
            style={styles.filters}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('dailyLog.filterLabel')}
          >
            <Chip
              label={t('dailyLog.filterAll')}
              count={counts.all}
              selected={filter === 'all'}
              role="radio"
              onPress={() => setFilter('all')}
            />
            <Chip
              label={t('dailyLog.filterLeftover')}
              count={counts.leftover}
              selected={filter === 'leftover'}
              role="radio"
              onPress={() => setFilter('leftover')}
            />
            <Chip
              label={t('dailyLog.chipSoldOut')}
              count={counts.soldout}
              selected={filter === 'soldout'}
              role="radio"
              onPress={() => setFilter('soldout')}
            />
            <Chip
              label={t('dailyLog.chipEmpty')}
              count={counts.empty}
              selected={filter === 'empty'}
              role="radio"
              onPress={() => setFilter('empty')}
            />
          </View>

          {filteredItems.length === 0 ? (
            <View style={styles.filterEmpty}>
              <AppText variant="labelMd" color="textMuted" align="center">
                {t('dailyLog.filterEmptyMessage')}
              </AppText>
            </View>
          ) : (
            <ResponsiveGrid minItemWidth={theme.layout.dailyLogRowMin} maxColumns={2} gap="md">
              {filteredItems.map((item, index) => {
                const row = rows[item.id] ?? null;
                const leftover = row ? Math.max(0, row.produced - row.sold) : null;
                const pickedUp = saved.get(item.id)?.picked_up ?? 0;
                const dirty = isDirty(item.id);
                const err = row
                  ? rowError({ produced: String(row.produced), sold: String(row.sold) })
                  : null;
                return (
                  <FadeRise key={item.id} index={index}>
                    <Card
                      testID={`log-row-${item.id}`}
                      padding="md"
                      style={[
                        styles.row,
                        theme.scheme === 'light' ? styles.rowFrame : null,
                        row === null ? styles.rowEmpty : null,
                        dirty ? styles.rowDirty : null,
                      ]}
                    >
                      <View style={styles.rowTop}>
                        <PhotoThumb
                          variant="thumb"
                          path={item.photo_path}
                          label={item.name}
                          category={item.category}
                        />
                        <View style={styles.info}>
                          <View style={styles.nameLine}>
                            <AppText variant="bodyStrong" style={styles.name} numberOfLines={2}>
                              {item.name}
                            </AppText>
                            {dirty ? (
                              <View
                                style={styles.dirtyDot}
                                accessible
                                accessibilityLabel={t('dailyLog.unsavedDot')}
                                testID={`log-dirty-${item.id}`}
                              />
                            ) : null}
                          </View>
                          <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
                            {item.category}
                          </AppText>
                          {pickedUp > 0 ? (
                            <View style={styles.metaRow}>
                              <Icon name="hash" size="xs" color="textMuted" />
                              <AppText
                                variant="captionXs"
                                color="textMuted"
                                numberOfLines={1}
                                style={styles.flex}
                              >
                                {t('dailyLog.pickedUp', { count: pickedUp })}
                              </AppText>
                            </View>
                          ) : null}
                        </View>
                        <View style={styles.leftBlock}>
                          <AppText
                            variant="metricLg"
                            color={
                              row === null ? 'placeholder' : leftover! > 0 ? 'success' : 'textMuted'
                            }
                            style={styles.leftValue}
                            testID={`log-leftover-${item.id}`}
                          >
                            {row === null ? '–' : leftover}
                          </AppText>
                          <AppText
                            variant={row === null || leftover! === 0 ? 'captionXs' : 'micro'}
                            color="textMuted"
                            style={styles.leftLabel}
                          >
                            {row === null
                              ? t('dailyLog.chipEmpty')
                              : leftover! > 0
                                ? t('dailyLog.leftoverShort')
                                : t('dailyLog.chipSoldOut')}
                          </AppText>
                        </View>
                      </View>

                      <View style={styles.steppers}>
                        <Stepper
                          fieldLabel={t('dailyLog.produced')}
                          label={t('dailyLog.producedFor', { item: item.name })}
                          value={row?.produced ?? 0}
                          min={0}
                          max={MAX_COUNT}
                          onChange={(produced) => set(item.id, { produced })}
                          testID={`log-produced-${item.id}-field`}
                          valueTestID={`log-produced-${item.id}`}
                        />
                        <Stepper
                          fieldLabel={t('dailyLog.sold')}
                          label={t('dailyLog.soldFor', { item: item.name })}
                          value={row?.sold ?? 0}
                          min={pickedUp}
                          max={Math.max(pickedUp, row?.produced ?? 0)}
                          onChange={(sold) => set(item.id, { sold })}
                          testID={`log-sold-${item.id}-field`}
                          valueTestID={`log-sold-${item.id}`}
                        />
                      </View>

                      {err ? (
                        <AppText variant="labelSm" color="danger" role="alert">
                          {t(err)}
                        </AppText>
                      ) : null}
                    </Card>
                  </FadeRise>
                );
              })}
            </ResponsiveGrid>
          )}
        </View>
      </View>
    </Screen>
  );
}

type HeroStatProps = {
  label: string;
  value: number;
  alt?: boolean;
  wide: boolean;
};

function HeroStat({ label, value, alt = false, wide }: HeroStatProps) {
  const styles = useStyles();
  return (
    <View
      style={[styles.stat, alt ? styles.statAlt : null, wide ? styles.statWide : styles.statPhone]}
    >
      <AppText
        variant="captionXs"
        color={alt ? 'onHeroSuccess' : 'onHeroMuted'}
        style={styles.statLabel}
      >
        {label}
      </AppText>
      <AppText variant="titleLg" color={alt ? 'onHeroSuccess' : 'onHero'} style={styles.tabular}>
        {value}
      </AppText>
    </View>
  );
}

type ProgressRailProps = {
  filled: number;
  total: number;
  percent: number;
  label: string;
  a11yLabel: string;
};

function ProgressRail({ filled, total, percent, label, a11yLabel }: ProgressRailProps) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const [trackWidth, setTrackWidth] = useState(0);
  const width = useSharedValue(0);

  useEffect(() => {
    const target = trackWidth * (percent / 100);
    width.set(
      motionEnabled ? withTiming(target, { duration: theme.motion.slow, easing: easeOut }) : target,
    );
  }, [trackWidth, percent, motionEnabled, theme.motion.slow, width]);

  const fillStyle = useAnimatedStyle(() => ({ width: width.get() }));

  return (
    <View style={styles.progress}>
      <View style={styles.progressTop}>
        <AppText variant="labelSm" color="onHeroMuted" style={styles.flex}>
          {label}
        </AppText>
        <AppText variant="labelSm" color="onHero" style={styles.tabular}>
          {percent}%
        </AppText>
      </View>
      <View
        style={styles.track}
        onLayout={(event) => setTrackWidth(Math.round(event.nativeEvent.layout.width))}
        accessibilityRole="progressbar"
        accessibilityLabel={a11yLabel}
        accessibilityValue={{ min: 0, max: total, now: filled }}
      >
        <Animated.View style={[styles.fill, fillStyle]} />
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.xl,
    gap: t.spacing.lg,
  },
  flex: { flex: 1, minWidth: 0 },
  tabular: { fontVariant: ['tabular-nums'] },

  // Summary card: the leftover is the headline, the progress rail explains how complete the day is.
  // The gradient is the card, so its radius clips its own fill; no overflow hidden (keeps the shadow).
  hero: {
    ...t.floating,
    borderRadius: t.radius.xl,
    padding: t.spacing.lgx,
    gap: t.spacing.md,
  },
  heroWide: { padding: t.spacing.xl, gap: t.spacing.lg },
  heroTop: { gap: t.spacing.md },
  heroTopWide: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xl },
  heroMain: { flex: 1, minWidth: 0, gap: t.spacing.xs },
  kickerRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  kicker: { textTransform: 'uppercase' },
  heroNumberRow: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm },
  progress: { gap: t.spacing.xs, marginTop: t.spacing.sm },
  progressTop: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  track: {
    height: t.layout.progressHeight,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroTile,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.heroDot,
  },
  stats: { flexDirection: 'row', gap: t.spacing.sm },
  statsWide: {
    flexDirection: 'column',
    width: t.layout.dailyLogStatsWidth,
    flexShrink: 0,
  },
  stat: {
    minWidth: 0,
    gap: 0,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.sm,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.heroGlow,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.heroTile,
  },
  statPhone: { flex: 1 },
  statAlt: {
    borderColor: t.colors.heroSuccessBorder,
    backgroundColor: t.colors.heroSuccessSoft,
  },
  statWide: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  statLabel: { textTransform: 'uppercase' },

  offer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    padding: t.spacing.sm,
    paddingLeft: t.spacing.md,
    borderWidth: t.layout.hairline,
    borderColor: t.colors.heroGlow,
    borderRadius: t.radius.lg,
    backgroundColor: t.colors.heroTile,
  },
  offerStack: { flexDirection: 'column', alignItems: 'stretch' },
  offerLead: {
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
  },
  offerLeadFlex: { flex: 1 },
  offerIcon: {
    width: t.spacing.xxl,
    height: t.spacing.xxl,
    flexShrink: 0,
    borderRadius: t.radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.heroGlow,
  },
  offerCopy: { flex: 1, minWidth: 0 },
  offerButton: {
    minHeight: t.layout.chipHeight,
    paddingHorizontal: t.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: t.spacing.xs,
    borderRadius: t.radius.sm,
    backgroundColor: t.colors.onHero,
    flexShrink: 0,
  },
  offerButtonStack: { alignSelf: 'stretch', minHeight: t.layout.minTouchTarget },

  // Menu section
  section: { gap: t.spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  filterEmpty: {
    paddingVertical: t.spacing.xxl,
    paddingHorizontal: t.spacing.lg,
    borderWidth: t.layout.hairline,
    borderStyle: 'dashed',
    borderColor: t.colors.tearLine,
    borderRadius: t.radius.lg,
  },

  // Rows: photo and name, the leftover on the right, then two compact steppers.
  row: { borderRadius: t.radius.card, gap: t.spacing.md },
  // Light cards have no border; reserve the hairline so the dirty/empty edge never shifts layout.
  rowFrame: { borderWidth: t.layout.hairline, borderColor: 'transparent' },
  rowEmpty: {
    borderWidth: t.layout.hairline,
    borderStyle: 'dashed',
    borderColor: t.colors.tearLine,
    backgroundColor: 'transparent',
  },
  rowDirty: {
    borderWidth: t.layout.hairline,
    borderColor: t.colors.urgencyBorder,
  },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  info: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  nameLine: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  name: { flexShrink: 1, minWidth: 0 },
  dirtyDot: {
    width: t.layout.canteenLiveDot,
    height: t.layout.canteenLiveDot,
    flexShrink: 0,
    borderRadius: t.radius.pill,
    borderWidth: 2,
    borderColor: t.colors.urgencySoft,
    backgroundColor: t.colors.urgency,
  },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  leftBlock: { width: t.layout.dailyLogLeftoverWidth, alignItems: 'flex-end', gap: 0 },
  leftValue: { textAlign: 'right' },
  leftLabel: { textAlign: 'right' },
  steppers: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },

  // Save dock
  dock: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  dockStack: { flexDirection: 'column', alignItems: 'stretch', gap: t.spacing.sm },
  dockText: { minWidth: 0, gap: t.spacing.xs / 2 },
  dockTextFlex: { flex: 1 },
  dockStatus: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  statusDot: {
    width: t.layout.canteenLiveDot,
    height: t.layout.canteenLiveDot,
    flexShrink: 0,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.success,
  },
  statusDotDirty: { backgroundColor: t.colors.urgency },
  statusDotInvalid: { backgroundColor: t.colors.danger },
}));
