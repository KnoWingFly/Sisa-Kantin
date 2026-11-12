import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import {
  AppText,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  FadeRise,
  Icon,
  PressableScale,
  ResponsiveGrid,
  Screen,
  SegmentedControl,
  Skeleton,
  StatusChip,
  Toast,
} from '@/components';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { useNow } from '@/hooks/useNow';
import { formatDate, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme } from '@/theme';

import { fetchMyOrders, orderKeys, type MyOrder } from './api';
import {
  dayBucket,
  filterHistory,
  groupHistoryByDay,
  historyCounts,
  historySummary,
  nextDeadlineMs,
  sortActive,
  sortHistory,
  type HistoryFilter,
  type HistorySummary,
} from './grouping';
import { OrderCard, OrderHistoryRow } from './OrderCard';

/** Splits orders into active (reserved) and history, keeping the server's order within each. */
export function splitOrders(orders: MyOrder[]): { active: MyOrder[]; history: MyOrder[] } {
  return {
    active: orders.filter((order) => order.status === 'reserved'),
    history: orders.filter((order) => order.status !== 'reserved'),
  };
}

type Tab = 'active' | 'history';
const RECENT_HISTORY = 3;
const HISTORY_FILTERS = ['picked_up', 'cancelled', 'expired'] as const;
/** setTimeout overflows above this; a later deadline simply refetches when the timer fires. */
const MAX_TIMEOUT_MS = 2_147_000_000;

export function MyOrdersScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { breakpoint, width } = useBreakpoint();
  // A wide desktop keeps tickets/ledger beside a rail, so the page never leaves half the canvas
  // empty; below that the single column fills the width on its own.
  const rail = breakpoint === 'desktop' && width >= theme.layout.ordersRailBreakpoint;
  const [tab, setTab] = useState<Tab>('active');
  const [filter, setFilter] = useState<HistoryFilter>('all');
  const [toast, setToast] = useState<string | null>(null);
  const orders = useQuery({
    queryKey: orderKeys.mine,
    queryFn: fetchMyOrders,
    refetchInterval: 30_000,
  });

  const { active, history } = splitOrders(orders.data ?? []);
  const activeOrders = sortActive(active);
  const historyOrders = sortHistory(history);
  const counts = historyCounts(historyOrders);
  const visibleHistory = filterHistory(historyOrders, filter);
  const groups = groupHistoryByDay(visibleHistory);
  const summary = historySummary(historyOrders);
  // Minute clock for the day headings (Hari ini / Kemarin) and the deadline timer.
  const nowMs = useNow(60_000);

  // Leave the active list at the exact moment its nearest ticket expires, instead of waiting for
  // the next 30s poll: get_my_orders projects a passed deadline to 'expired' on the next read.
  const nearestDeadline = nextDeadlineMs(activeOrders, nowMs);
  const { refetch } = orders;
  useEffect(() => {
    if (nearestDeadline === null) return;
    const delay = Math.min(Math.max(nearestDeadline - Date.now() + 1_000, 1_000), MAX_TIMEOUT_MS);
    const timer = setTimeout(() => void refetch(), delay);
    return () => clearTimeout(timer);
  }, [nearestDeadline, refetch]);

  const recentSection =
    historyOrders.length > 0 ? (
      <View style={styles.section}>
        <View style={styles.sectionHead}>
          <AppText variant="titleMd" role="heading" aria-level={2} style={styles.flex}>
            {t('orders.recentHistory')}
          </AppText>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={t('orders.viewHistory')}
            onPress={() => setTab('history')}
            style={styles.link}
          >
            <AppText variant="labelMd" color="primaryText">
              {t('orders.viewHistory')}
            </AppText>
            <Icon name="chevron-right" size="sm" color="primaryText" />
          </PressableScale>
        </View>
        <View style={styles.rows}>
          {historyOrders.slice(0, RECENT_HISTORY).map((order, index) => (
            <FadeRise key={order.id} index={index}>
              <OrderHistoryRow order={order} showDate />
            </FadeRise>
          ))}
        </View>
      </View>
    ) : null;

  const summaryCard = summary.portions > 0 ? <ImpactSummary summary={summary} rail={rail} /> : null;

  const filterChips = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.filterScroll}
      contentContainerStyle={styles.filterRow}
      accessibilityLabel={t('orders.filterLabel')}
    >
      <Chip
        role="radio"
        label={t('orders.filterAll', { count: counts.all })}
        selected={filter === 'all'}
        onPress={() => setFilter('all')}
      />
      {HISTORY_FILTERS.map((status) => (
        <Chip
          key={status}
          role="radio"
          label={t('orders.filterStatus', {
            status: t(`orders.historyStatus.${status}`),
            count: counts[status],
          })}
          selected={filter === status}
          onPress={() => setFilter(status)}
        />
      ))}
    </ScrollView>
  );

  const filterCard = (
    <View style={styles.railCard}>
      <AppText variant="labelMd" role="heading" aria-level={2}>
        {t('orders.filterLabel')}
      </AppText>
      <View
        accessibilityRole="radiogroup"
        aria-label={t('orders.filterLabel')}
        style={styles.filterRows}
      >
        <FilterRow
          label={t('orders.filterAll', { count: counts.all })}
          selected={filter === 'all'}
          onPress={() => setFilter('all')}
        />
        {HISTORY_FILTERS.map((status) => (
          <FilterRow
            key={status}
            label={t('orders.filterStatus', {
              status: t(`orders.historyStatus.${status}`),
              count: counts[status],
            })}
            selected={filter === status}
            onPress={() => setFilter(status)}
          />
        ))}
      </View>
    </View>
  );

  const historyList =
    visibleHistory.length === 0 ? (
      <EmptyState
        icon="history"
        title={t('orders.filterEmptyTitle')}
        message={t('orders.filterEmptyMessage')}
        action={{ label: t('orders.showAll'), onPress: () => setFilter('all') }}
      />
    ) : (
      groups.map((group) => {
        const bucket = dayBucket(group.date, nowMs);
        return (
          <View key={group.date} style={styles.group}>
            <View style={styles.groupHead}>
              <AppText variant="labelMd" color="textMuted" role="heading" aria-level={3}>
                {bucket === 'today'
                  ? t('orders.dayToday')
                  : bucket === 'yesterday'
                    ? t('orders.dayYesterday')
                    : formatDate(group.date, i18n.language)}
              </AppText>
              <AppText variant="captionXs" color="textMuted">
                {t('orders.dayCount', { count: group.orders.length })}
              </AppText>
            </View>
            <View style={styles.rows}>
              {group.orders.map((order, index) => (
                <FadeRise key={order.id} index={index}>
                  <OrderHistoryRow order={order} />
                </FadeRise>
              ))}
            </View>
          </View>
        );
      })
    );

  const activeMain =
    activeOrders.length === 0 ? (
      historyOrders.length === 0 ? (
        <EmptyState
          icon="ticket"
          title={t('orders.emptyTitle')}
          message={t('orders.emptyMessage')}
          action={{ label: t('orders.browse'), onPress: () => router.navigate('/student') }}
        />
      ) : (
        <View style={[styles.emptyCard, rail ? styles.emptyCardWide : null]}>
          <View style={styles.emptyIcon}>
            <Icon name="ticket" size="xl" color="primary" />
          </View>
          <View style={[styles.emptyCopy, rail ? styles.flex : null]}>
            <AppText variant="titleMd" align={rail ? 'left' : 'center'} role="heading">
              {t('orders.noActive')}
            </AppText>
            <AppText color="textMuted" align={rail ? 'left' : 'center'}>
              {t('orders.noActiveMessage')}
            </AppText>
          </View>
          <View style={[styles.emptyActions, rail ? styles.emptyActionsWide : null]}>
            <Button
              label={t('orders.browse')}
              icon="utensils"
              onPress={() => router.navigate('/student')}
            />
            <Button
              label={t('orders.viewHistoryCount', { count: historyOrders.length })}
              variant="secondary"
              onPress={() => setTab('history')}
            />
          </View>
        </View>
      )
    ) : (
      <ResponsiveGrid minItemWidth={theme.layout.gridCellMin} maxColumns={2}>
        {activeOrders.map((order, index) => (
          <FadeRise key={order.id} index={index}>
            <OrderCard order={order} onCancelled={() => setToast(t('orders.cancelled'))} />
          </FadeRise>
        ))}
      </ResponsiveGrid>
    );

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={orders.isRefetching}
      onRefresh={() => void orders.refetch()}
    >
      <StudentPageHeader
        title={t('orders.screenTitle')}
        icon="receipt"
        bottom="xl"
        action={
          active.length > 0 ? (
            <StatusChip tone="primary" label={t('orders.pendingChip', { count: active.length })} />
          ) : null
        }
      >
        <SegmentedControl
          tone={breakpoint === 'phone' ? 'hero' : 'default'}
          label={t('orders.tabsLabel')}
          value={tab}
          onChange={setTab}
          options={[
            {
              value: 'active',
              icon: 'timer',
              label: t('orders.tabActive', { count: active.length }),
            },
            {
              value: 'history',
              icon: 'history',
              label: t('orders.tabHistory', { count: history.length }),
            },
          ]}
        />
      </StudentPageHeader>
      <View style={[styles.body, breakpoint !== 'phone' ? styles.bodyWide : null]}>
        {toast ? <Toast message={toast} tone="success" onHide={() => setToast(null)} /> : null}
        {orders.isPending ? (
          <View style={[styles.list, rail ? styles.listWide : null]} aria-hidden>
            <View style={styles.main}>
              {tab === 'active' ? (
                <Skeleton height={theme.layout.thumbSize * 5} radius="lg" />
              ) : (
                <>
                  <Skeleton
                    height={theme.layout.quickActionIcon + theme.spacing.xl * 2}
                    radius="lg"
                  />
                  <View style={styles.chipRow}>
                    {[0, 1, 2, 3].map((index) => (
                      <Skeleton
                        key={index}
                        width={theme.layout.avatar.lg}
                        height={theme.layout.chipHeight}
                        radius="pill"
                      />
                    ))}
                  </View>
                </>
              )}
              <View style={styles.rows}>
                {[0, 1, 2, 3].slice(0, tab === 'active' ? 3 : 4).map((index) => (
                  <Skeleton
                    key={index}
                    height={theme.layout.avatarRow + theme.spacing.xl}
                    radius="lg"
                  />
                ))}
              </View>
            </View>
            {rail ? (
              <View style={styles.rail}>
                <Skeleton height={theme.layout.thumbSize * 3} radius="lg" />
                <Skeleton height={theme.layout.thumbSize * 2} radius="lg" />
              </View>
            ) : null}
          </View>
        ) : orders.isError ? (
          <ErrorState message={rpcErrorText(t, orders.error)} onRetry={() => orders.refetch()} />
        ) : tab === 'active' ? (
          rail ? (
            <View style={styles.columns}>
              <View style={styles.main}>{activeMain}</View>
              {recentSection || summaryCard ? (
                <View style={styles.rail}>
                  {recentSection}
                  {summaryCard}
                </View>
              ) : null}
            </View>
          ) : (
            <>
              {activeMain}
              {recentSection}
            </>
          )
        ) : historyOrders.length === 0 ? (
          <EmptyState
            icon="history"
            title={t('orders.historyEmpty')}
            message={t('orders.historyEmptyMessage')}
            action={{ label: t('orders.browse'), onPress: () => router.navigate('/student') }}
          />
        ) : rail ? (
          <View style={styles.columns}>
            <View style={styles.main}>{historyList}</View>
            <View style={styles.rail}>
              {filterCard}
              {summaryCard}
            </View>
          </View>
        ) : (
          <>
            {summaryCard}
            {filterChips}
            {historyList}
          </>
        )}
      </View>
    </Screen>
  );
}

/** Green impact card: horizontal on phones, a stacked card in the desktop rail. */
function ImpactSummary({ summary, rail = false }: { summary: HistorySummary; rail?: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const link = (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={t('orders.summaryLinkA11y')}
      onPress={() => router.navigate('/student/impact')}
      style={styles.link}
    >
      <AppText variant="labelMd" color="primaryText">
        {t('orders.summaryLink')}
      </AppText>
      <Icon name="chevron-right" size="sm" color="primaryText" />
    </PressableScale>
  );
  if (rail) {
    return (
      <View style={[styles.summary, styles.summaryRail]}>
        <View style={styles.summaryHead}>
          <View style={styles.summaryIcon}>
            <Icon name="leaf" size="lg" color="success" />
          </View>
          <AppText variant="labelSm" color="textMuted" style={styles.flex}>
            {t('orders.summaryLabel')}
          </AppText>
        </View>
        <AppText variant="titleMd">
          {t('orders.summaryPortions', { count: summary.portions })}
        </AppText>
        <AppText variant="labelSm" color="textMuted">
          {t('orders.summarySaved', { amount: formatRupiah(summary.saved) })}
        </AppText>
        {link}
      </View>
    );
  }
  return (
    <View style={styles.summary}>
      <View style={styles.summaryIcon}>
        <Icon name="leaf" size="lg" color="success" />
      </View>
      <View style={styles.flex}>
        <AppText variant="labelSm" color="textMuted">
          {t('orders.summaryLabel')}
        </AppText>
        <AppText variant="titleMd">
          {t('orders.summaryPortions', { count: summary.portions })}
        </AppText>
        <AppText variant="labelSm" color="textMuted">
          {t('orders.summarySaved', { amount: formatRupiah(summary.saved) })}
        </AppText>
      </View>
      {link}
    </View>
  );
}

/** Vertical radio row in the desktop filter card; the count is part of the label. */
function FilterRow({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  return (
    <PressableScale
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={styles.filterRowItem}
    >
      <AppText variant="bodyMedium" style={styles.flex} numberOfLines={1}>
        {label}
      </AppText>
      <View style={[styles.radio, selected ? styles.radioOn : null]}>
        {selected ? <View style={styles.radioDot} /> : null}
      </View>
    </PressableScale>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  body: {
    padding: t.layout.gutter,
    paddingBottom: t.spacing.xxl,
    marginTop: -t.spacing.md,
    gap: t.spacing.xl,
  },
  bodyWide: { marginTop: 0 },
  list: { gap: t.spacing.lg },
  listWide: { flexDirection: 'row', alignItems: 'flex-start' },
  main: { flex: 1, minWidth: 0, gap: t.spacing.xl },
  rail: { width: t.layout.ordersRailWidth, gap: t.spacing.xl },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xl },
  chipRow: { flexDirection: 'row', gap: t.spacing.sm },
  rows: { gap: t.spacing.sm },
  section: { gap: t.spacing.md, width: '100%' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  link: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs / 2,
    minHeight: t.layout.minTouchTarget,
    paddingHorizontal: t.spacing.xs,
  },
  emptyCard: {
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.xl,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    width: '100%',
    ...t.elevation,
  },
  emptyCardWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xl,
    paddingHorizontal: t.spacing.xxl,
    paddingVertical: t.spacing.xl,
  },
  emptyCopy: { gap: t.spacing.xs },
  emptyIcon: {
    width: t.layout.quickActionIcon,
    height: t.layout.quickActionIcon,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  emptyActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: t.spacing.sm,
  },
  emptyActionsWide: { flexWrap: 'nowrap', justifyContent: 'flex-end', flexShrink: 0 },
  railCard: {
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  filterRows: { gap: t.spacing.sm },
  filterRowItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    minHeight: t.layout.minTouchTarget + t.spacing.sm,
    paddingHorizontal: t.layout.cardPadding,
    borderRadius: t.radius.button,
    backgroundColor: t.colors.surfaceAlt,
  },
  radio: {
    width: t.spacing.xl,
    height: t.spacing.xl,
    borderRadius: t.radius.pill,
    borderWidth: t.layout.fieldBorder,
    borderColor: t.colors.borderInput,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { borderColor: t.colors.primaryBright },
  radioDot: {
    width: t.spacing.md,
    height: t.spacing.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
  },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.successSoft,
  },
  summaryRail: { flexDirection: 'column', alignItems: 'stretch' },
  summaryHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  summaryIcon: {
    width: t.layout.quickActionIcon,
    height: t.layout.quickActionIcon,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  filterScroll: { marginHorizontal: -t.layout.gutter },
  filterRow: { gap: t.spacing.sm, paddingHorizontal: t.layout.gutter },
  group: { gap: t.spacing.sm },
  groupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
}));
