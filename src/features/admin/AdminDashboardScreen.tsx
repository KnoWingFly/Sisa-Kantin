import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, useWindowDimensions } from 'react-native';

import {
  AppText,
  CountUp,
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  PressableScale,
  SegmentedControl,
} from '@/components';
import { useNow } from '@/hooks/useNow';
import { formatCount, formatDateTime, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import {
  adminKeys,
  fetchCampusImpact,
  fetchSales,
  PERIODS,
  type CampusRow,
  type Period,
} from './api';
import { AdminPage } from './AdminPage';
import { TopMenusCard } from './TopMenusCard';

const TOP_MENUS_ON_DASHBOARD = 5;

const ATTENTION_IDLE_DAYS = 7;
const MS_PER_DAY = 86_400_000;
const MIN_BAR_PERCENT = 2;
const PERIOD_LABELS: Record<Period, 'week' | 'month' | 'all'> = {
  week: 'week',
  month: 'month',
  all: 'all',
};

type Reason = 'reasonInactive' | 'reasonNeverSignedIn' | 'reasonNoActivity';

/** One reason per canteen, most serious first: inactive, never signed in, no activity for 7 days. */
export function attentionReason(row: CampusRow, nowMs: number): Reason | null {
  if (!row.is_active) return 'reasonInactive';
  if (row.has_account && row.last_sign_in_at === null) return 'reasonNeverSignedIn';
  const last = row.last_activity_at ? new Date(row.last_activity_at).getTime() : null;
  if (last === null || nowMs - last > ATTENTION_IDLE_DAYS * MS_PER_DAY) return 'reasonNoActivity';
  return null;
}

/** Admin dashboard: campus totals for a period, per-canteen bars and the "needs attention" list. */
export function AdminDashboardScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.wideBreakpoint;
  const [period, setPeriod] = useState<Period>('week');
  const impact = useQuery({
    queryKey: adminKeys.impact(period),
    queryFn: () => fetchCampusImpact(period),
  });
  const sales = useQuery({
    queryKey: adminKeys.sales(null, '30d'),
    queryFn: () => fetchSales(null, '30d'),
  });
  const rows = impact.data ?? [];
  const totals = rows.reduce(
    (acc, r) => ({
      portions: acc.portions + r.portions_saved,
      rupiah: acc.rupiah + r.rupiah_saved,
    }),
    { portions: 0, rupiah: 0 },
  );
  const activeCount = rows.filter((r) => r.is_active).length;
  const inactiveCount = rows.length - activeCount;
  const sorted = [...rows].sort(
    (a, b) => b.portions_saved - a.portions_saved || a.canteen_name.localeCompare(b.canteen_name),
  );
  const most = Math.max(1, ...rows.map((r) => r.portions_saved));
  const now = useNow(60_000);
  const attention = rows.flatMap((row) => {
    const reason = attentionReason(row, now);
    return reason ? [{ row, reason }] : [];
  });
  const open = (id: string) => router.push({ pathname: '/admin/canteens/[id]', params: { id } });

  const texts = (row: CampusRow, reason: Reason) => {
    if (reason === 'reasonInactive') {
      return {
        title: t('admin.dashboard.inactiveTitle', { name: row.canteen_name }),
        sub: t('admin.dashboard.inactiveSub'),
        icon: 'circle-minus' as const,
      };
    }
    if (reason === 'reasonNeverSignedIn') {
      return {
        title: t('admin.dashboard.neverSignedInTitle', { name: row.canteen_name }),
        sub: t('admin.dashboard.neverSignedInSub'),
        icon: 'user-x' as const,
      };
    }
    return {
      title: t('admin.dashboard.noActivityTitle', { name: row.canteen_name }),
      sub: row.last_activity_at
        ? t('admin.dashboard.noActivitySub', {
            when: formatDateTime(row.last_activity_at, i18n.language),
          })
        : t('admin.dashboard.neverActiveSub'),
      icon: 'triangle-alert' as const,
    };
  };

  return (
    <AdminPage
      title={t('admin.pageTitle')}
      subtitle={t('admin.dashboard.subtitle')}
      refreshing={impact.isRefetching}
      onRefresh={() => void impact.refetch()}
      action={
        <SegmentedControl
          label={t('admin.dashboard.period')}
          options={PERIODS.map((value) => ({
            value,
            label: t(`admin.dashboard.${PERIOD_LABELS[value]}`),
            testID: `dashboard-period-${value}`,
          }))}
          value={period}
          onChange={setPeriod}
        />
      }
    >
      {impact.isPending ? (
        <Loading />
      ) : impact.isError ? (
        <ErrorState message={rpcErrorText(t, impact.error)} onRetry={() => impact.refetch()} />
      ) : (
        <>
          <View style={styles.summary}>
            <View style={[styles.metrics, wide ? styles.metricsWide : null]}>
              <View style={styles.metric}>
                <AppText variant="labelMd" color="textMuted">
                  {t('admin.dashboard.portions')}
                </AppText>
                <View style={styles.valueRow}>
                  <CountUp
                    value={totals.portions}
                    format={(n) => formatCount(n, i18n.language)}
                    variant="metricXl"
                  />
                  <AppText variant="labelMd" color="textMuted">
                    {t('admin.dashboard.portionsUnit')}
                  </AppText>
                </View>
              </View>
              <View style={styles.metric}>
                <AppText variant="labelMd" color="textMuted">
                  {t('admin.dashboard.rupiah')}
                </AppText>
                <CountUp value={totals.rupiah} format={formatRupiah} variant="metricXl" />
                <AppText variant="labelSm" color="textMuted">
                  {t('admin.dashboard.rupiahCaption')}
                </AppText>
              </View>
              <View style={styles.metric}>
                <View style={styles.labelRow}>
                  <AppText variant="labelMd" color="textMuted">
                    {t('admin.dashboard.activeCanteens')}
                  </AppText>
                  {activeCount > 0 ? (
                    <View style={styles.live}>
                      <View style={styles.liveDot} />
                      <AppText variant="labelSm" color="success">
                        {t('admin.dashboard.operational')}
                      </AppText>
                    </View>
                  ) : null}
                </View>
                <View style={styles.valueRow}>
                  <CountUp
                    value={activeCount}
                    format={(n) => formatCount(n, i18n.language)}
                    variant="metricXl"
                    color="success"
                  />
                  <AppText variant="labelMd" color="textMuted" style={styles.flexShrink}>
                    {t('admin.dashboard.ofRegistered', { total: rows.length })}
                  </AppText>
                </View>
                {inactiveCount > 0 ? (
                  <AppText variant="labelSm" color="textMuted">
                    {t('admin.dashboard.inactiveCount', { count: inactiveCount })}
                  </AppText>
                ) : null}
              </View>
            </View>
          </View>

          <View style={[styles.columns, wide ? styles.columnsWide : null]}>
            <View style={[styles.section, wide ? styles.left : null]}>
              <View style={styles.sectionHead}>
                <AppText variant="titleLg" role="heading">
                  {t('admin.dashboard.perCanteen')}
                </AppText>
                <AppText variant="labelMd" color="textMuted">
                  {t('admin.dashboard.perCanteenSubtitle')}
                </AppText>
              </View>
              <Card padding="xl">
                {sorted.length === 0 ? (
                  <EmptyState title={t('admin.dashboard.perCanteenEmpty')} icon="store" />
                ) : (
                  <View style={styles.bars}>
                    {sorted.map((row) => (
                      <View key={row.canteen_id}>
                        <View
                          style={[styles.bar, row.is_active ? null : styles.dim]}
                          accessible
                          accessibilityLabel={t('admin.dashboard.rowA11y', {
                            canteen: row.canteen_name,
                            portions: row.portions_saved,
                          })}
                        >
                          <View style={styles.barText}>
                            <View style={styles.barName}>
                              <View style={styles.barDot} />
                              <AppText
                                variant="bodyStrong"
                                numberOfLines={1}
                                style={styles.flexShrink}
                              >
                                {row.canteen_name}
                              </AppText>
                            </View>
                            <AppText variant="bodyStrong">
                              {formatCount(row.portions_saved, i18n.language)}{' '}
                              <AppText variant="labelSm" color="textMuted">
                                {t('admin.dashboard.portionsUnit')}
                              </AppText>
                            </AppText>
                          </View>
                          <View style={styles.track}>
                            <View
                              style={[
                                styles.fill,
                                {
                                  width: `${Math.max(MIN_BAR_PERCENT, (row.portions_saved / most) * 100)}%`,
                                },
                              ]}
                            />
                          </View>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </Card>
            </View>

            <View style={[styles.section, wide ? styles.right : null]}>
              <View style={styles.attentionHead}>
                <View style={styles.attentionTitle}>
                  <AppText variant="titleLg" role="heading">
                    {t('admin.dashboard.attention')}
                  </AppText>
                  {attention.length > 0 ? (
                    <View style={styles.count}>
                      <AppText variant="captionXs" color="dangerText">
                        {attention.length}
                      </AppText>
                    </View>
                  ) : null}
                </View>
                {attention.length > 0 ? (
                  <AppText variant="labelSm" color="textMuted">
                    {t('admin.dashboard.attentionHint')}
                  </AppText>
                ) : null}
              </View>
              <Card padding="lg">
                {attention.length === 0 ? (
                  <View style={styles.allGood}>
                    <Icon name="circle-check" size="lg" color="success" />
                    <AppText color="success" variant="bodyMedium">
                      {t('admin.dashboard.allGood')}
                    </AppText>
                  </View>
                ) : (
                  <View style={styles.attentionList}>
                    {attention.map(({ row, reason }) => {
                      const text = texts(row, reason);
                      const inactive = reason === 'reasonInactive';
                      return (
                        <View
                          key={row.canteen_id}
                          style={[
                            styles.attention,
                            inactive ? styles.attentionNeutral : styles.attentionUrgent,
                          ]}
                        >
                          <View style={styles.attentionIcon}>
                            <Icon name={text.icon} color={inactive ? 'textMuted' : 'urgency'} />
                          </View>
                          <View style={styles.flex}>
                            <AppText variant="bodyStrong" style={styles.snug}>
                              {text.title}
                            </AppText>
                            <AppText variant="labelSm" color="textMuted">
                              {text.sub}
                            </AppText>
                          </View>
                          <PressableScale
                            accessibilityRole="link"
                            accessibilityLabel={t('admin.dashboard.viewA11y', {
                              name: row.canteen_name,
                            })}
                            onPress={() => open(row.canteen_id)}
                            style={styles.view}
                          >
                            <AppText variant="bodyStrong" color="primaryText">
                              {t('admin.dashboard.view')}
                            </AppText>
                          </PressableScale>
                        </View>
                      );
                    })}
                  </View>
                )}
              </Card>
            </View>
          </View>
          <View style={styles.section}>
            <View style={styles.sectionHead}>
              <AppText variant="titleLg" role="heading">
                {t('admin.sales.favoritesTitle')}
              </AppText>
              <AppText variant="labelMd" color="textMuted">
                {t('admin.sales.favoritesHint')}
              </AppText>
            </View>
            {sales.isPending ? (
              <Loading />
            ) : sales.isError ? (
              <ErrorState message={rpcErrorText(t, sales.error)} onRetry={() => sales.refetch()} />
            ) : (
              <TopMenusCard menus={sales.data.top_menus} limit={TOP_MENUS_ON_DASHBOARD} />
            )}
          </View>
        </>
      )}
    </AdminPage>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  flexShrink: { flexShrink: 1 },
  snug: { lineHeight: t.type.labelMd.lineHeight + t.spacing.xs },
  summary: {
    backgroundColor: t.colors.surface,
    borderRadius: t.radius.card,
    padding: t.spacing.xl,
    ...t.floating,
  },
  metrics: { gap: t.spacing.xl },
  metricsWide: { flexDirection: 'row' },
  metric: { flexGrow: 1, flexShrink: 1, minWidth: 0, gap: t.spacing.sm },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: t.spacing.sm, flexWrap: 'wrap' },
  live: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  liveDot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.success,
  },
  columns: { gap: t.spacing.lg },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start' },
  section: { gap: t.spacing.md },
  left: { flex: 2 },
  right: { flex: 1 },
  sectionHead: { gap: t.spacing.xs / 2, paddingHorizontal: t.spacing.xs },
  bars: { gap: t.spacing.xl },
  bar: { gap: t.spacing.sm },
  dim: { opacity: t.opacity.pressed },
  barText: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  barName: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm, flexShrink: 1 },
  barDot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.primaryBright,
  },
  track: {
    height: t.layout.barTrack,
    padding: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: t.radius.pill, backgroundColor: t.colors.primaryBright },
  attentionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
    paddingHorizontal: t.spacing.xs,
  },
  attentionTitle: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  count: {
    minWidth: t.spacing.xl,
    height: t.spacing.xl,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  allGood: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    paddingVertical: t.spacing.md,
  },
  attentionList: { gap: t.spacing.sm },
  attention: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.md,
    padding: t.spacing.md,
    borderRadius: t.radius.button,
  },
  attentionUrgent: { backgroundColor: t.colors.urgencySoft },
  attentionNeutral: { backgroundColor: t.colors.surfaceAlt },
  attentionIcon: {
    width: t.layout.iconTile - t.spacing.xs,
    height: t.layout.iconTile - t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  view: {
    paddingHorizontal: t.spacing.xs,
    minHeight: t.layout.minTouchTarget,
    justifyContent: 'center',
  },
}));
