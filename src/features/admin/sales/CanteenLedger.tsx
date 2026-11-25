import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import {
  AppText,
  EmptyState,
  FadeRise,
  Icon,
  JellyRadio,
  PopOnChange,
  PressableScale,
  easeOut,
  useMotionEnabled,
} from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { makeStyles, useTheme } from '@/theme';

import type { SalesCanteen } from '../api';
import { StatusPill } from '../StatusPill';
import { canteenShare, rankById, totalOf } from './derive';
import { SplitRail } from './SplitRail';

type Filter = 'all' | 'sold' | 'silent';

type CanteenLedgerProps = {
  /** Every canteen the RPC returned, already sorted by total (then name). */
  rows: readonly SalesCanteen[];
  /** Campus total recorded value in the period, for each row's share. */
  campusTotal: number;
  /** Canteen whose menus are open in the rail (wide) or panel (narrow). */
  selectedId: string | null;
  /** One flexible row on desktop; stacked rows when the ledger column is narrower. */
  wideRows: boolean;
  onSelect: (row: SalesCanteen) => void;
};

function RowChevron({ hovered, selected }: { hovered: boolean; selected: boolean }) {
  const styles = useStyles();
  const theme = useTheme();
  const motionEnabled = useMotionEnabled();
  const x = useSharedValue(0);

  useEffect(() => {
    const to = hovered && !selected ? theme.spacing.xs / 2 : 0;
    x.set(motionEnabled ? withTiming(to, { duration: theme.motion.fast, easing: easeOut }) : to);
  }, [hovered, selected, motionEnabled, theme.motion.fast, theme.spacing.xs, x]);

  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));

  return (
    <Animated.View style={[styles.chevron, slide]}>
      <Icon name="chevron-right" size="sm" color={hovered ? 'primaryText' : 'textMuted'} />
    </Animated.View>
  );
}

function CanteenRow({
  row,
  rank,
  index,
  wide,
  selected,
  campusTotal,
  onSelect,
}: {
  row: SalesCanteen;
  rank: number | null;
  index: number;
  wide: boolean;
  selected: boolean;
  campusTotal: number;
  onSelect: (row: SalesCanteen) => void;
}) {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const [hovered, setHovered] = useState(false);
  const total = totalOf(row);
  const regularPortions = row.has_logs ? row.logged_portions : 0;
  const share = Math.round(canteenShare(row, campusTotal) * 100);
  const rankLabel = rank === null ? t('admin.sales.rankNone') : String(rank).padStart(2, '0');
  const caption =
    total > 0
      ? t('admin.sales.shareOfCampus', { percent: share })
      : row.has_logs
        ? t('admin.sales.noSalesLong')
        : t('admin.sales.noLogsLong');
  const composition = row.has_logs
    ? t('admin.sales.composition', {
        rescue: formatCount(row.portions, i18n.language),
        regular: formatCount(regularPortions, i18n.language),
      })
    : t('admin.sales.compositionRescueOnly', {
        rescue: formatCount(row.portions, i18n.language),
      });
  const label =
    total > 0
      ? t('admin.sales.rowA11y', {
          name: row.name,
          total: formatRupiah(total),
          rescue: formatRupiah(row.revenue),
          regular: formatRupiah(row.has_logs ? row.logged_revenue : 0),
        })
      : t('admin.sales.rowA11yEmpty', { name: row.name });

  return (
    <FadeRise index={index}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ selected }}
        onPress={() => onSelect(row)}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={({ pressed }) => [
          styles.row,
          wide ? styles.rowWide : styles.rowStacked,
          hovered || pressed ? styles.rowHover : null,
          selected ? styles.rowSelected : null,
          !row.is_active && !selected ? styles.rowDim : null,
        ]}
      >
        {wide ? (
          <>
            <AppText variant="labelSm" color="textMuted" style={styles.rank}>
              {rankLabel}
            </AppText>

            <View style={styles.identity}>
              <View style={styles.nameRow}>
                <AppText variant="bodyStrong" numberOfLines={1} style={styles.name}>
                  {row.name}
                </AppText>
                {!row.is_active ? (
                  <StatusPill label={t('admin.sales.inactiveTag')} tone="neutral" plain />
                ) : null}
                {!row.has_logs ? (
                  <StatusPill label={t('admin.sales.noLogsTag')} tone="neutral" plain />
                ) : null}
              </View>
              <AppText variant="captionXs" color="textMuted" numberOfLines={1}>
                {caption}
              </AppText>
            </View>

            <View style={styles.composition}>
              <SplitRail
                rescue={row.revenue}
                regular={row.has_logs ? row.logged_revenue : 0}
                size="row"
                index={index}
              />
              <AppText variant="captionXs" color="textMuted" numberOfLines={1}>
                {composition}
              </AppText>
            </View>

            <View style={styles.totalCell}>
              <AppText variant="bodyStrong" numberOfLines={1} style={styles.money}>
                {formatRupiah(total)}
              </AppText>
              <AppText variant="captionXs" color="textMuted">
                {t('admin.sales.portionsShort', {
                  count: row.portions + regularPortions,
                  value: formatCount(row.portions + regularPortions, i18n.language),
                })}
              </AppText>
            </View>

            <View style={styles.action}>
              <AppText
                variant="labelMd"
                color={selected || hovered ? 'primaryText' : 'textMuted'}
                numberOfLines={1}
              >
                {selected ? t('admin.sales.rowActionSelected') : t('admin.sales.rowAction')}
              </AppText>
              {selected ? (
                <PopOnChange trigger={selected} popOnMount from={0.9}>
                  <Icon name="check" size="sm" color="primaryText" />
                </PopOnChange>
              ) : (
                <RowChevron hovered={hovered} selected={selected} />
              )}
            </View>
          </>
        ) : (
          <>
            <View style={styles.narrowTop}>
              <AppText variant="labelSm" color="textMuted" style={styles.rank}>
                {rankLabel}
              </AppText>
              <View style={styles.identity}>
                <View style={styles.nameRow}>
                  <AppText variant="bodyStrong" numberOfLines={1} style={styles.name}>
                    {row.name}
                  </AppText>
                  {!row.is_active ? (
                    <StatusPill label={t('admin.sales.inactiveTag')} tone="neutral" plain />
                  ) : null}
                  {!row.has_logs ? (
                    <StatusPill label={t('admin.sales.noLogsTag')} tone="neutral" plain />
                  ) : null}
                </View>
                <AppText variant="captionXs" color="textMuted" numberOfLines={1}>
                  {caption}
                </AppText>
              </View>
              <View style={styles.totalCell}>
                <AppText variant="bodyStrong" numberOfLines={1} style={styles.money}>
                  {formatRupiah(total)}
                </AppText>
                <AppText variant="captionXs" color="textMuted">
                  {t('admin.sales.portionsShort', {
                    count: row.portions + regularPortions,
                    value: formatCount(row.portions + regularPortions, i18n.language),
                  })}
                </AppText>
              </View>
            </View>

            <SplitRail
              rescue={row.revenue}
              regular={row.has_logs ? row.logged_revenue : 0}
              size="row"
              index={index}
            />

            <View style={styles.narrowBottom}>
              <AppText variant="captionXs" color="textMuted" style={styles.name}>
                {composition}
              </AppText>
              <View style={styles.narrowAction}>
                <AppText variant="labelMd" color="primaryText">
                  {t('admin.sales.rowMenuAction')}
                </AppText>
                <Icon name="chevron-right" size="sm" color="primaryText" />
              </View>
            </View>
          </>
        )}
      </PressableScale>
    </FadeRise>
  );
}

function LedgerHead() {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.headRow} aria-hidden>
      <View style={styles.rank} />
      <AppText variant="captionXs" color="textMuted" style={[styles.upper, styles.identity]}>
        {t('admin.sales.colCanteen')}
      </AppText>
      <AppText variant="captionXs" color="textMuted" style={[styles.upper, styles.composition]}>
        {t('admin.sales.colComposition')}
      </AppText>
      <AppText
        variant="captionXs"
        color="textMuted"
        style={[styles.upper, styles.totalCell, styles.totalHead]}
      >
        {t('admin.sales.totalRecorded')}
      </AppText>
      <View style={styles.action} />
    </View>
  );
}

/**
 * Searchable, ranked canteen ledger. Rows are ruled (no cards): rank, name and status, the two-source
 * rail, the recorded total and the menu action. A zero row gets no rank and no bar, because a rank
 * or a minimum fill would invent an order the data does not support.
 */
export function CanteenLedger({
  rows,
  campusTotal,
  selectedId,
  wideRows,
  onSelect,
}: CanteenLedgerProps) {
  const styles = useStyles();
  const theme = useTheme();
  const { t } = useTranslation();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');

  const sold = rows.filter((row) => totalOf(row) > 0).length;
  const counts = { all: rows.length, sold, silent: rows.length - sold };
  const needle = search.trim().toLowerCase();
  const visible = rows.filter(
    (row) =>
      (filter === 'all' || (filter === 'sold') === totalOf(row) > 0) &&
      (needle === '' || row.name.toLowerCase().includes(needle)),
  );
  const ranks = rankById(rows);

  function clearFilters() {
    setSearch('');
    setFilter('all');
  }

  return (
    <View style={styles.section}>
      <View style={styles.head}>
        <AppText variant="titleLg" role="heading">
          {t('admin.sales.perCanteen')}
        </AppText>
        <AppText variant="labelSm" color="textMuted">
          {t('admin.sales.perCanteenHint')}
        </AppText>
      </View>

      <View style={styles.toolbar}>
        <View style={styles.search}>
          <Icon name="search" color="textMuted" />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder={t('admin.sales.searchPlaceholder')}
            placeholderTextColor={theme.colors.placeholder}
            accessibilityLabel={t('admin.sales.searchPlaceholder')}
            autoCapitalize="none"
            autoCorrect={false}
            style={[styles.searchInput, { color: theme.colors.text }]}
          />
          {search.length > 0 ? (
            <PressableScale
              accessibilityRole="button"
              accessibilityLabel={t('admin.sales.clearSearch')}
              onPress={() => setSearch('')}
              style={styles.clear}
            >
              <Icon name="x" size="sm" color="textMuted" />
            </PressableScale>
          ) : null}
        </View>

        <JellyRadio
          label={t('admin.sales.filters')}
          wrap
          gap={theme.spacing.xs}
          options={(['all', 'sold', 'silent'] as const).map((value) => ({
            value,
            label: t(
              value === 'all'
                ? 'admin.sales.filterAll'
                : value === 'sold'
                  ? 'admin.sales.filterSold'
                  : 'admin.sales.filterSilent',
              { count: counts[value] },
            ),
          }))}
          value={filter}
          onChange={setFilter}
        />
      </View>

      {rows.length === 0 ? (
        <EmptyState
          title={t('admin.sales.emptyTitle')}
          message={t('admin.sales.emptyMessage')}
          icon="store"
        />
      ) : visible.length === 0 ? (
        <EmptyState
          title={t('admin.sales.noMatchTitle')}
          message={t('admin.sales.noMatchMessage')}
          icon="search"
          action={{ label: t('admin.sales.showAll'), onPress: clearFilters }}
        />
      ) : (
        <View style={styles.ledger}>
          {wideRows ? <LedgerHead /> : null}
          {visible.map((row, index) => (
            <CanteenRow
              key={row.canteen_id}
              row={row}
              rank={ranks.get(row.canteen_id) ?? null}
              index={index}
              wide={wideRows}
              selected={row.canteen_id === selectedId}
              campusTotal={campusTotal}
              onSelect={onSelect}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  section: { gap: t.spacing.md, minWidth: 0 },
  head: { gap: t.spacing.xs / 2 },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.lg,
    flexWrap: 'wrap',
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.spacing.lg,
    ...t.elevation,
  },
  search: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: t.layout.statTileMin * 2,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.inputHeight - t.spacing.xs,
    paddingHorizontal: t.spacing.lg,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    ...t.type.body,
    paddingVertical: t.spacing.sm,
    outlineWidth: 0,
  },
  clear: {
    width: t.layout.icon.xl,
    height: t.layout.icon.xl,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ledger: { width: '100%' },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    paddingHorizontal: t.spacing.md,
    paddingBottom: t.spacing.md,
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.text,
  },
  upper: { textTransform: 'uppercase' },
  rank: {
    width: t.spacing.xl,
    fontVariant: ['tabular-nums'],
    textAlign: 'center',
  },
  identity: { flex: 2, minWidth: 0, gap: t.spacing.xs / 2 },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    flexWrap: 'wrap',
  },
  name: { flex: 1, minWidth: 0 },
  composition: { flex: 1.3, minWidth: 0, gap: t.spacing.xs },
  totalCell: { flex: 1, minWidth: 0, alignItems: 'flex-end', gap: t.spacing.xs / 2 },
  totalHead: { textAlign: 'right' },
  money: { fontVariant: ['tabular-nums'] },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: t.spacing.xs,
    width: t.layout.iconTile * 2.2,
  },
  chevron: { alignItems: 'center', justifyContent: 'center' },
  row: {
    paddingHorizontal: t.spacing.md,
    paddingVertical: t.spacing.lg,
    borderBottomWidth: t.layout.hairline,
    borderBottomColor: t.colors.border,
    borderRadius: t.radius.sm,
    minHeight: t.layout.tableRowMin,
  },
  rowWide: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  rowStacked: { gap: t.spacing.md },
  rowHover: { backgroundColor: t.colors.surface },
  rowSelected: { backgroundColor: t.colors.primarySoft },
  rowDim: { opacity: t.opacity.pressed },
  narrowTop: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.md },
  narrowBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  narrowAction: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
}));
