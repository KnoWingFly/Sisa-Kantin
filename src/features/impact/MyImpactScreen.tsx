import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Card,
  CountUp,
  EmptyState,
  ErrorState,
  FloatingSummaryCard,
  PhotoThumb,
  Screen,
  Skeleton,
} from '@/components';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { fetchMyOrders, fetchOrderExtras, orderKeys } from '@/features/orders/api';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme } from '@/theme';

import { fetchMyImpact, fetchMyWeeklyImpact, impactKeys, type WeeklyImpactDay } from './api';

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
const RECENT_MAX = 5;

/** Weekday key of a Jakarta calendar date ("YYYY-MM-DD"). */
export function dayKeyOf(ymd: string): (typeof DAY_KEYS)[number] {
  return DAY_KEYS[new Date(`${ymd}T12:00:00Z`).getUTCDay()] ?? 'mon';
}

/** Bar height share (0..1) of each day against the busiest day; zero days get 0. */
export function barShares(days: WeeklyImpactDay[]): number[] {
  const max = Math.max(0, ...days.map((d) => d.portions));
  return days.map((d) => (max === 0 ? 0 : d.portions / max));
}

function WeeklyBars({ days }: { days: WeeklyImpactDay[] }) {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const shares = barShares(days);
  return (
    <View style={styles.bars}>
      {days.map((d, index) => {
        const today = index === days.length - 1;
        const key = dayKeyOf(d.day);
        const height = Math.max(
          theme.spacing.sm,
          Math.round((shares[index] ?? 0) * theme.layout.weekBarsHeight),
        );
        return (
          <View
            key={d.day}
            style={styles.barCol}
            accessible
            accessibilityLabel={t('impact.weeklyBarA11y', {
              day: t(`impact.dayShort.${key}`),
              count: d.portions,
            })}
          >
            <View style={styles.countSlot}>
              {d.portions > 0 ? (
                <View style={[styles.count, today ? styles.countToday : null]}>
                  <AppText variant="captionXs" color={today ? 'onPrimary' : 'text'}>
                    {String(d.portions)}
                  </AppText>
                </View>
              ) : (
                <AppText variant="captionXs" color="textMuted">
                  -
                </AppText>
              )}
            </View>
            <View style={styles.barTrack}>
              <View
                style={[
                  styles.bar,
                  { height },
                  d.portions > 0 ? styles.barFilled : styles.barEmpty,
                ]}
              />
            </View>
            <AppText
              variant="captionXs"
              color={today ? 'text' : 'textMuted'}
              style={today ? styles.todayLabel : null}
            >
              {t(`impact.dayShort.${key}`)}
            </AppText>
          </View>
        );
      })}
    </View>
  );
}

export function MyImpactScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const impact = useQuery({ queryKey: impactKeys.mine, queryFn: fetchMyImpact });
  const weekly = useQuery({ queryKey: impactKeys.weekly, queryFn: fetchMyWeeklyImpact });
  const orders = useQuery({ queryKey: orderKeys.mine, queryFn: fetchMyOrders });
  const recent = (orders.data ?? [])
    .filter((o) => o.status === 'picked_up')
    .sort((a, b) => (b.picked_up_at ?? '').localeCompare(a.picked_up_at ?? ''))
    .slice(0, RECENT_MAX);
  const ids = recent.map((o) => o.listing_id);
  const extras = useQuery({
    queryKey: orderKeys.extras(ids),
    queryFn: () => fetchOrderExtras(ids),
    enabled: ids.length > 0,
  });
  const { wide } = useBreakpoint();
  const wideLayout = wide;
  const refetchAll = () => {
    void impact.refetch();
    void weekly.refetch();
    void orders.refetch();
  };

  return (
    <Screen padded={false} safeTop={false} refreshing={impact.isRefetching} onRefresh={refetchAll}>
      <StudentPageHeader title={t('impact.screenTitle')} bottom={wideLayout ? 'lg' : 'huge'} />
      <View style={styles.body}>
        {impact.isPending ? (
          <View style={[styles.summaryFloat, wideLayout ? styles.summaryWide : null]}>
            <Skeleton height={theme.layout.thumbSize * 2} radius="lg" />
          </View>
        ) : impact.isError ? (
          <ErrorState message={rpcErrorText(t, impact.error)} onRetry={() => impact.refetch()} />
        ) : impact.data.picked_up_orders === 0 ? (
          <EmptyState
            icon="leaf"
            title={t('impact.emptyTitle')}
            message={t('impact.emptyMessage')}
            action={{ label: t('orders.browse'), onPress: () => router.navigate('/student') }}
          />
        ) : (
          <>
            <FloatingSummaryCard
              style={[styles.summaryFloat, wideLayout ? styles.summaryWide : null]}
              testID="impact-summary"
            >
              <View style={styles.metrics}>
                <View style={styles.flex}>
                  <CountUp
                    value={impact.data.rupiah_saved}
                    format={formatRupiah}
                    variant="metricLg"
                    color="success"
                    testID="impact-rupiah"
                  />
                  <AppText variant="labelSm" color="textMuted">
                    {t('impact.totalSaved')}
                  </AppText>
                </View>
                <View style={styles.flex}>
                  <CountUp
                    value={impact.data.portions_saved}
                    format={(count) => t('impact.portionsBig', { count })}
                    variant="metricLg"
                    color="primaryText"
                  />
                  <AppText variant="labelSm" color="textMuted">
                    {t('impact.portionsCaption')}
                  </AppText>
                </View>
              </View>
            </FloatingSummaryCard>

            <View style={[styles.cols, wide ? styles.colsWide : null]}>
              <View style={[styles.section, wide ? styles.flex : null]}>
                <View style={styles.sectionHead}>
                  <AppText variant="titleMd" role="heading" aria-level={2} style={styles.flex}>
                    {t('impact.weekly')}
                  </AppText>
                  <AppText variant="captionXs" color="primaryText">
                    {t('impact.last7Days')}
                  </AppText>
                </View>
                <Card>
                  <AppText variant="bodyMedium">{t('impact.weeklyCardTitle')}</AppText>
                  {weekly.isPending ? (
                    <Skeleton height={theme.layout.weekBarsHeight} radius="lg" />
                  ) : weekly.isError ? (
                    <ErrorState
                      message={rpcErrorText(t, weekly.error)}
                      onRetry={() => weekly.refetch()}
                    />
                  ) : (
                    <WeeklyBars days={weekly.data} />
                  )}
                </Card>
              </View>

              {recent.length > 0 ? (
                <View style={[styles.section, wide ? styles.flex : null]}>
                  <AppText variant="titleMd" role="heading" aria-level={2}>
                    {t('impact.recentTitle')}
                  </AppText>
                  <View style={styles.list}>
                    {recent.map((order) => {
                      const extra = extras.data?.[order.listing_id];
                      const saved =
                        (order.unit_normal_price - order.unit_discount_price) * order.quantity;
                      return (
                        <View key={order.id} style={styles.row} testID={`recent-${order.id}`}>
                          <PhotoThumb
                            path={extra?.photo_path}
                            label={order.listing_title}
                            category={extra?.category}
                            variant="thumb"
                            style={styles.rowThumb}
                          />
                          <View style={styles.flex}>
                            <AppText variant="bodyMedium" numberOfLines={1} style={styles.rowTitle}>
                              {order.listing_title}
                            </AppText>
                            <AppText variant="labelSm" color="textMuted" numberOfLines={1}>
                              {order.canteen_name}
                            </AppText>
                          </View>
                          <View style={styles.rowEnd}>
                            <AppText variant="captionXs" color="textMuted">
                              {formatDateTime(
                                order.picked_up_at ?? order.created_at,
                                i18n.language,
                              )}
                            </AppText>
                            <AppText variant="labelMd" color="success">
                              {t('impact.recentSaved', { amount: formatRupiah(saved) })}
                            </AppText>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </View>
          </>
        )}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  body: { paddingHorizontal: t.layout.gutter, paddingBottom: t.spacing.xl, gap: t.spacing.xl },
  summaryFloat: { marginTop: -t.spacing.xxl },
  summaryWide: { marginTop: 0 },
  metrics: { flexDirection: 'row', gap: t.spacing.md },
  section: { gap: t.spacing.md },
  cols: { gap: t.spacing.xl },
  colsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  list: { gap: t.spacing.md },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: t.spacing.xs,
  },
  barCol: { flex: 1, alignItems: 'center', gap: t.spacing.sm },
  countSlot: { minHeight: t.spacing.xl, justifyContent: 'center' },
  count: {
    paddingHorizontal: t.spacing.sm - t.spacing.xs / 2,
    paddingVertical: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
  },
  countToday: { backgroundColor: t.colors.primary },
  barTrack: { height: t.layout.weekBarsHeight, justifyContent: 'flex-end' },
  bar: {
    width: t.layout.weekBarWidth,
    borderTopLeftRadius: t.radius.sm,
    borderTopRightRadius: t.radius.sm,
  },
  barFilled: { backgroundColor: t.colors.primaryBright },
  barEmpty: { backgroundColor: t.colors.surfaceAlt },
  todayLabel: { fontWeight: t.type.bodyStrong.fontWeight },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.card,
    backgroundColor: t.colors.surface,
    ...t.elevation,
  },
  rowThumb: { width: t.layout.avatar.md + t.spacing.xs, height: t.layout.avatar.md + t.spacing.xs },
  rowTitle: { fontWeight: t.type.bodyStrong.fontWeight },
  rowEnd: { alignItems: 'flex-end', gap: t.spacing.xs },
}));
