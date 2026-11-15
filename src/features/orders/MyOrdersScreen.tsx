import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import {
  AppText,
  Button,
  EmptyState,
  ErrorState,
  FadeRise,
  Icon,
  JellyRadio,
  PressableScale,
  ResponsiveGrid,
  Screen,
  SegmentedControl,
  Skeleton,
  StatusChip,
  Toast,
} from '@/components';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { fetchMyImpact, impactKeys, type MyImpact } from '@/features/impact/api';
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
  nextDeadlineMs,
  sortActive,
  sortHistory,
  type HistoryFilter,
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
  // The summary card is all-time, not the capped 100-order history: this RPC aggregates every
  // picked-up order in the database for this student.
  const impact = useQuery({ queryKey: impactKeys.mine, queryFn: fetchMyImpact });

  const { active, history } = splitOrders(orders.data ?? []);
  const activeOrders = sortActive(active);
  const historyOrders = sortHistory(history);
  const counts = historyCounts(historyOrders);
  const visibleHistory = filterHistory(historyOrders, filter);
  const groups = groupHistoryByDay(visibleHistory);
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

  const summaryCard = impact.data ? (
    impact.data.picked_up_orders > 0 ? (
      <ImpactSummary summary={impact.data} rail={rail} />
    ) : null
  ) : impact.isPending && historyOrders.length > 0 ? (
    <ImpactSummary summary={undefined} rail={rail} />
  ) : null;

  const filterOptions = [
    { value: 'all' as const, label: t('orders.filterAll', { count: counts.all }) },
    ...HISTORY_FILTERS.map((status) => ({
      value: status,
      label: t('orders.filterStatus', {
        status: t(`orders.historyStatus.${status}`),
        count: counts[status],
      }),
    })),
  ];

  const filterChips = (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.filterScroll}
      contentContainerStyle={styles.filterRow}
    >
      <JellyRadio
        label={t('orders.filterLabel')}
        options={filterOptions}
        value={filter}
        onChange={setFilter}
      />
    </ScrollView>
  );

  const filterCard = (
    <View style={styles.railCard}>
      <AppText variant="labelMd" role="heading" aria-level={2}>
        {t('orders.filterLabel')}
      </AppText>
      <JellyRadio
        label={t('orders.filterLabel')}
        wrap
        options={filterOptions}
        value={filter}
        onChange={setFilter}
      />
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

  // A tuck only reads right when the first block is a real surface: tickets, the no-active card,
  // or the green summary. Bare empty/loading/error text keeps the rounded sheet edge.
  const firstBlockIsCard =
    !orders.isPending &&
    !orders.isError &&
    (tab === 'active'
      ? activeOrders.length > 0 || historyOrders.length > 0
      : historyOrders.length > 0 && summaryCard != null);
  const tucked = breakpoint === 'phone' && firstBlockIsCard;

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={orders.isRefetching}
      onRefresh={() => void orders.refetch()}
    >
      <StudentPageHeader
        title={t('orders.screenTitle')}
        bottom="xl"
        overlap={tucked ? 'xl' : undefined}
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
      <View
        style={[
          styles.body,
          breakpoint !== 'phone' ? styles.bodyWide : null,
          tucked ? styles.bodyTucked : null,
        ]}
      >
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
function ImpactSummary({
  summary,
  rail = false,
}: {
  summary: MyImpact | undefined;
  rail?: boolean;
}) {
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
  const numbers = summary ? (
    <>
      <AppText variant="titleMd">
        {t('orders.summaryPortions', { count: summary.portions_saved })}
      </AppText>
      <AppText variant="labelSm" color="textMuted">
        {t('orders.summarySaved', { amount: formatRupiah(summary.rupiah_saved) })}
      </AppText>
    </>
  ) : (
    <View style={styles.summaryLoading} aria-hidden>
      <Skeleton width="70%" height={20} />
      <Skeleton width="50%" height={14} />
    </View>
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
        {numbers}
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
        {numbers}
      </View>
      {link}
    </View>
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
  /** The tucked card starts at the band's flow edge, so the 24px tuck is all visible blue. */
  bodyTucked: { marginTop: 0, paddingTop: 0 },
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
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.lg,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.successSoft,
  },
  summaryRail: { flexDirection: 'column', alignItems: 'stretch' },
  summaryLoading: { gap: t.spacing.sm, flex: 1, minWidth: 0 },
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
