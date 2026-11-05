import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Avatar,
  Card,
  EmptyState,
  ErrorState,
  FadeRise,
  FloatingSummaryCard,
  Icon,
  CountUp,
  MetricRow,
  QuickAction,
  Screen,
  ScreenHeader,
  SegmentedControl,
  Skeleton,
  StatusChip,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useNow } from '@/hooks/useNow';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { formatCount, formatDate, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import {
  canteenKeys,
  fetchCanteen,
  fetchCanteenOrders,
  fetchTodaySummary,
  todayJakarta,
  type CanteenOrder,
} from './api';
import { effectiveStatus, isWaiting, STATUS_TONE, timeAgo } from './orderView';
import { useCanteenRealtime } from './useCanteenRealtime';

type OrderTab = 'active' | 'done';

/** Canteen Beranda (DESIGN.md section 11, screen 07). */
export function DashboardScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const canteenId = useSession().profile?.canteen_id ?? null;
  const nowMs = useNow(30_000);
  const desktop = useBreakpoint().breakpoint === 'desktop';
  const [tab, setTab] = useState<OrderTab>('active');
  useCanteenRealtime(canteenId);

  const canteen = useQuery({
    queryKey: canteenKeys.info,
    queryFn: () => fetchCanteen(canteenId as string),
    enabled: canteenId !== null,
  });
  const summary = useQuery({
    queryKey: canteenKeys.summary,
    queryFn: fetchTodaySummary,
    refetchInterval: 30_000,
  });
  const orders = useQuery({
    queryKey: canteenKeys.orders,
    queryFn: () => fetchCanteenOrders(canteenId as string),
    enabled: canteenId !== null,
    // Pickups don't change stock, so poll as well as listening to listing changes.
    refetchInterval: 30_000,
  });

  const retry = () => {
    void canteen.refetch();
    void summary.refetch();
    void orders.refetch();
  };
  const count = (value: number | undefined) => formatCount(value ?? 0, i18n.language);

  const all = orders.data ?? [];
  const waiting = all.filter((o) => isWaiting(o, nowMs));
  const pickedUp = all.filter((o) => o.status === 'picked_up');
  const shown = tab === 'active' ? waiting : all.filter((o) => !isWaiting(o, nowMs));
  const ordersToday =
    (summary.data?.reserved_portions ?? 0) + (summary.data?.picked_up_portions ?? 0);

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={summary.isRefetching}
      onRefresh={retry}
      testID="canteen-dashboard"
    >
      <ScreenHeader
        variant="card"
        eyebrow={formatDate(todayJakarta(nowMs), i18n.language)}
        title={canteen.data?.name ?? t('nav.home')}
        action={
          <View style={styles.headerActions}>
            <StatusChip label={t('canteen.status.active')} tone="success" icon="circle-check" />
            <NotificationBell tone="hero" />
          </View>
        }
      >
        {canteen.data?.location ? (
          <View style={styles.location}>
            <Icon name="store" size="md" color="onHeroMuted" />
            <AppText variant="body" color="onHeroMuted" numberOfLines={1} style={styles.rowText}>
              {canteen.data.location}
            </AppText>
          </View>
        ) : null}
      </ScreenHeader>
      <View style={[styles.body, desktop ? styles.bodyWide : null]}>
        <View style={[styles.col, desktop ? styles.colMain : null]}>
          <FloatingSummaryCard testID="canteen-orders-today">
            <View style={styles.summaryTop}>
              <View style={styles.rowText}>
                <AppText variant="labelMd" color="textMuted">
                  {t('canteen.ordersToday')}
                </AppText>
                {summary.isPending || orders.isPending ? (
                  <Skeleton height={40} width="40%" />
                ) : (
                  <CountUp
                    value={ordersToday}
                    format={count}
                    variant="metricXl"
                    color="primaryText"
                  />
                )}
              </View>
              <View style={styles.summaryIcon}>
                <Icon name="receipt-text" size="xl" color="primaryText" />
              </View>
            </View>
            {summary.isPending || orders.isPending ? null : (
              <>
                <View style={styles.progress} aria-hidden>
                  <View style={[styles.progressDone, { flex: pickedUp.length }]} />
                  <View style={[styles.progressWaiting, { flex: waiting.length }]} />
                </View>
                <View
                  style={styles.legend}
                  accessible
                  accessibilityLabel={t('canteen.progressA11y', {
                    done: pickedUp.length,
                    waiting: waiting.length,
                  })}
                >
                  <View style={styles.legendItem}>
                    <View style={[styles.dot, styles.dotDone]} />
                    <AppText variant="captionXs" color="success">
                      {t('canteen.progressDone', { count: pickedUp.length })}
                    </AppText>
                  </View>
                  <View style={styles.legendItem}>
                    <View style={[styles.dot, styles.dotWaiting]} />
                    <AppText variant="captionXs" color="primaryText">
                      {t('canteen.progressWaiting', { count: waiting.length })}
                    </AppText>
                  </View>
                </View>
              </>
            )}
          </FloatingSummaryCard>

          <View style={styles.actions}>
            <QuickAction
              label={t('canteen.quick.createListing')}
              icon="store"
              onPress={() => router.push('/canteen/listing/new')}
              testID="quick-create-listing"
            />
            <QuickAction
              label={t('canteen.quick.log')}
              icon="clipboard-list"
              onPress={() => router.push('/canteen/log')}
              testID="quick-log"
            />
            <QuickAction
              label={t('canteen.quick.predictions')}
              icon="sparkles"
              onPress={() => router.push('/canteen/predictions')}
              testID="quick-predictions"
            />
            <QuickAction
              label={t('canteen.quick.menu')}
              icon="utensils"
              onPress={() => router.push('/canteen/menu')}
              testID="quick-menu"
            />
          </View>

          <AppText variant="titleMd" role="heading" aria-level={2}>
            {t('canteen.summaryTitle')}
          </AppText>
          {summary.isError ? (
            <ErrorState message={rpcErrorText(t, summary.error)} onRetry={retry} />
          ) : summary.isPending ? (
            <Skeleton height={96} radius="md" />
          ) : (
            <MetricRow
              testID="canteen-summary"
              metrics={[
                {
                  label: t('canteen.summary.logged'),
                  value: count(summary.data?.logged_items),
                  countUp: { value: summary.data?.logged_items ?? 0, format: count },
                  caption: t('canteen.summary.unitMenu'),
                },
                {
                  label: t('canteen.summary.listed'),
                  value: count(summary.data?.listed_portions),
                  countUp: { value: summary.data?.listed_portions ?? 0, format: count },
                  caption: t('canteen.summary.unitPortion'),
                  tone: 'primary',
                },
                {
                  label: t('canteen.summary.reserved'),
                  value: count(summary.data?.reserved_portions),
                  countUp: { value: summary.data?.reserved_portions ?? 0, format: count },
                  caption: t('canteen.summary.unitPortion'),
                  tone: 'urgency',
                },
                {
                  label: t('canteen.summary.pickedUp'),
                  value: count(summary.data?.picked_up_portions),
                  countUp: { value: summary.data?.picked_up_portions ?? 0, format: count },
                  caption: t('canteen.summary.unitPortion'),
                  tone: 'success',
                },
              ]}
            />
          )}
        </View>
        <View style={[styles.col, desktop ? styles.colSide : null]}>
          <View style={styles.sectionRow}>
            <AppText variant="titleMd" role="heading" aria-level={2} style={styles.rowText}>
              {t('canteen.incomingTitle')}
            </AppText>
            <View style={styles.segment}>
              <SegmentedControl<OrderTab>
                label={t('canteen.tabs.label')}
                value={tab}
                onChange={setTab}
                options={[
                  { value: 'active', label: t('canteen.tabs.active') },
                  { value: 'done', label: t('canteen.tabs.done') },
                ]}
              />
            </View>
          </View>
          {orders.isError ? (
            <ErrorState message={rpcErrorText(t, orders.error)} onRetry={retry} />
          ) : orders.isPending ? (
            <View style={styles.list} aria-hidden>
              <Skeleton height={64} radius="md" />
              <Skeleton height={64} radius="md" />
            </View>
          ) : shown.length === 0 ? (
            <EmptyState
              icon="inbox"
              title={tab === 'active' ? t('canteen.incomingEmpty') : t('canteen.incomingEmptyDone')}
              message={t('canteen.incomingEmptyMessage')}
              action={
                tab === 'active'
                  ? {
                      label: t('canteen.emptyAction'),
                      onPress: () => router.push('/canteen/listing/new'),
                    }
                  : undefined
              }
            />
          ) : (
            <View style={styles.list} testID="incoming-orders">
              {shown.map((order, index) => (
                <FadeRise key={order.id} index={index}>
                  <OrderRow order={order} nowMs={nowMs} />
                </FadeRise>
              ))}
            </View>
          )}
        </View>
      </View>
    </Screen>
  );
}

function OrderRow({ order, nowMs }: { order: CanteenOrder; nowMs: number }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const status = effectiveStatus(order, nowMs);
  const total = order.quantity * order.unit_discount_price;
  return (
    <Card testID={`order-${order.id}`}>
      <View style={styles.row}>
        <Avatar name={order.listings.title} />
        <View style={styles.rowText}>
          <AppText variant="labelMd" numberOfLines={1}>
            {t('canteen.orderLine', { title: order.listings.title, quantity: order.quantity })}
          </AppText>
          <AppText variant="captionXs" color="textMuted">
            {timeAgo(t, order.created_at, nowMs)}
          </AppText>
        </View>
        <View style={styles.rowEnd}>
          <StatusChip label={t(`canteen.orderStatus.${status}`)} tone={STATUS_TONE[status]} />
          <AppText variant="labelSm" color="textMuted">
            {formatRupiah(total)}
          </AppText>
        </View>
      </View>
    </Card>
  );
}

const useStyles = makeStyles((t) => ({
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  bodyWide: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xl },
  col: { gap: t.spacing.lg },
  colMain: { flex: 1.2, minWidth: 0 },
  colSide: { flex: 1, minWidth: 0 },
  body: {
    paddingHorizontal: t.layout.gutter,
    paddingBottom: t.spacing.xl,
    gap: t.spacing.lg,
    paddingTop: t.spacing.lg,
  },
  location: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  summaryTop: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  summaryIcon: {
    width: t.layout.thumbSm,
    height: t.layout.thumbSm,
    borderRadius: t.radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.primarySoft,
  },
  progress: {
    flexDirection: 'row',
    height: t.layout.progressHeight,
    borderRadius: t.radius.pill,
    overflow: 'hidden',
    backgroundColor: t.colors.surfaceAlt,
  },
  progressDone: { backgroundColor: t.colors.success },
  progressWaiting: { backgroundColor: t.colors.primaryBright },
  legend: { flexDirection: 'row', justifyContent: 'space-between' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  dot: {
    width: t.spacing.sm - t.spacing.xs / 2,
    height: t.spacing.sm - t.spacing.xs / 2,
    borderRadius: t.radius.pill,
  },
  dotDone: { backgroundColor: t.colors.success },
  dotWaiting: { backgroundColor: t.colors.primaryBright },
  actions: { flexDirection: 'row', gap: t.spacing.sm },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  segment: { minWidth: t.layout.columnWidth / 2 },
  list: { gap: t.spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  rowText: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  rowEnd: { alignItems: 'flex-end', gap: t.spacing.xs },
}));
