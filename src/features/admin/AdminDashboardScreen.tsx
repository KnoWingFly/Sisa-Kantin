import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, useWindowDimensions } from 'react-native';

import {
  AppText,
  CountUp,
  EmptyState,
  ErrorState,
  FadeRise,
  FadeSwap,
  PressableScale,
  SegmentedControl,
  Skeleton,
} from '@/components';
import { useNow } from '@/hooks/useNow';
import { formatCount, formatRupiah, formatTime } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { adminKeys, fetchCampusImpact, fetchSales, PERIODS, type Period } from './api';
import { AdminPage } from './AdminPage';
import { attentionReason, sortAttention } from './dashboard/attention';
import { AttentionQueue } from './dashboard/AttentionQueue';
import { FavoriteMenus } from './dashboard/FavoriteMenus';
import { Leaderboard } from './dashboard/Leaderboard';

const TOP_MENUS_ON_DASHBOARD = 5;

const PERIOD_LABELS: Record<Period, 'week' | 'month' | 'all'> = {
  week: 'week',
  month: 'month',
  all: 'all',
};

const BRIEF_KEYS = {
  week: 'admin.dashboard.briefWeek',
  month: 'admin.dashboard.briefMonth',
  all: 'admin.dashboard.briefAll',
} as const;

/**
 * Admin dashboard (DESIGN.md section 11, screen 01; direction "Briefing"). One sentence states the
 * period, a ruled band carries the three campus totals with their definitions, then the canteen
 * leaderboard and the action queue side by side, and the five favourite menus. Every number comes
 * from `admin_campus_impact` and `admin_canteen_sales`; a zero period says so instead of drawing a
 * decorative bar. Canvases are ruled, not nested cards, so the page reads as one document.
 */
export function AdminDashboardScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { width } = useWindowDimensions();
  const wide = width >= theme.layout.adminBoardBreakpoint;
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
  const now = useNow(60_000);
  const attention = sortAttention(
    rows.flatMap((row) => {
      const reason = attentionReason(row, now);
      return reason ? [{ row, reason }] : [];
    }),
  );
  const open = (id: string) => router.push({ pathname: '/admin/canteens/[id]', params: { id } });

  const updatedAt =
    impact.dataUpdatedAt > 0
      ? t('admin.dashboard.updatedAt', {
          time: formatTime(new Date(impact.dataUpdatedAt).toISOString(), i18n.language),
        })
      : null;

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
        <View style={styles.skeleton}>
          <Skeleton height={64} radius="md" />
          <Skeleton height={136} radius="lg" />
          <Skeleton height={264} radius="lg" />
          <Skeleton height={180} radius="lg" />
        </View>
      ) : impact.isError ? (
        <ErrorState message={rpcErrorText(t, impact.error)} onRetry={() => impact.refetch()} />
      ) : (
        <FadeSwap swapKey={period}>
          <View style={styles.board}>
            <FadeRise index={0}>
              <View style={styles.brief}>
                <AppText variant="title1" role="heading" aria-level={2} style={styles.briefText}>
                  {totals.portions > 0
                    ? t(BRIEF_KEYS[period], {
                        count: rows.length,
                        portions: formatCount(totals.portions, i18n.language),
                        rupiah: formatRupiah(totals.rupiah),
                      })
                    : t('admin.dashboard.briefEmpty')}
                </AppText>
                {updatedAt ? (
                  <AppText variant="labelSm" color="textMuted">
                    {updatedAt}
                  </AppText>
                ) : null}
              </View>
            </FadeRise>

            <FadeRise index={1}>
              <View style={styles.band}>
                <View style={[styles.metric, wide ? styles.metricWide : null]}>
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
                  <AppText variant="labelSm" color="textMuted">
                    {t('admin.dashboard.portionsCaption')}
                  </AppText>
                </View>

                <View
                  style={[
                    styles.metric,
                    wide ? styles.metricWide : styles.metricStacked,
                    wide ? styles.metricDividerWide : null,
                  ]}
                >
                  <AppText variant="labelMd" color="textMuted">
                    {t('admin.dashboard.rupiah')}
                  </AppText>
                  <View style={styles.valueRow}>
                    <CountUp value={totals.rupiah} format={formatRupiah} variant="metricXl" />
                  </View>
                  <AppText variant="labelSm" color="textMuted">
                    {t('admin.dashboard.rupiahCaption')}
                  </AppText>
                </View>

                <View
                  style={[
                    styles.metric,
                    wide ? styles.metricWide : styles.metricStacked,
                    wide ? styles.metricDividerWide : null,
                  ]}
                >
                  <View style={styles.labelRow}>
                    <AppText variant="labelMd" color="textMuted">
                      {t('admin.dashboard.activeCanteens')}
                    </AppText>
                    {activeCount > 0 ? (
                      <View style={styles.live}>
                        <View style={styles.liveDot} />
                        <AppText variant="captionXs" color="success">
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
                  <AppText variant="labelSm" color="textMuted">
                    {inactiveCount > 0
                      ? t('admin.dashboard.inactiveCount', { count: inactiveCount })
                      : t('admin.dashboard.activeAllCaption')}
                  </AppText>
                </View>
              </View>
            </FadeRise>

            <FadeRise index={2}>
              <View style={[styles.columns, wide ? styles.columnsWide : null]}>
                <View style={[styles.section, wide ? styles.left : null]}>
                  <View style={styles.sectionHead}>
                    <View style={styles.flex}>
                      <AppText variant="titleLg" role="heading">
                        {t('admin.dashboard.perCanteen')}
                      </AppText>
                      <AppText variant="labelSm" color="textMuted">
                        {totals.portions > 0
                          ? t('admin.dashboard.perCanteenSubtitle')
                          : t('admin.dashboard.emptyPeriodNote')}
                      </AppText>
                    </View>
                  </View>
                  {rows.length === 0 ? (
                    <EmptyState title={t('admin.dashboard.perCanteenEmpty')} icon="store" />
                  ) : (
                    <Leaderboard key={period} rows={sorted} total={totals.portions} onOpen={open} />
                  )}
                </View>

                <View style={[styles.section, wide ? styles.right : null]}>
                  <View style={styles.sectionHead}>
                    <View style={styles.flex}>
                      <View style={styles.titleRow}>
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
                      <AppText variant="labelSm" color="textMuted">
                        {attention.length > 0
                          ? t('admin.dashboard.attentionHint')
                          : t('admin.dashboard.allGoodSub')}
                      </AppText>
                    </View>
                  </View>
                  <AttentionQueue items={attention} onOpen={open} />
                </View>
              </View>
            </FadeRise>

            <FadeRise index={3}>
              <View style={styles.section}>
                <View style={styles.sectionHead}>
                  <View style={styles.flex}>
                    <AppText variant="titleLg" role="heading">
                      {t('admin.sales.favoritesTitle')}
                    </AppText>
                    <AppText variant="labelSm" color="textMuted">
                      {t('admin.sales.favoritesHint')}
                    </AppText>
                  </View>
                  <PressableScale
                    accessibilityRole="link"
                    accessibilityLabel={t('admin.dashboard.openSales')}
                    onPress={() => router.push('/admin/sales')}
                    style={styles.link}
                  >
                    <AppText variant="labelMd" color="primaryText">
                      {t('admin.dashboard.openSales')}
                    </AppText>
                  </PressableScale>
                </View>
                {sales.isPending ? (
                  <Skeleton height={120} radius="lg" />
                ) : sales.isError ? (
                  <ErrorState
                    message={rpcErrorText(t, sales.error)}
                    onRetry={() => sales.refetch()}
                  />
                ) : sales.data.top_menus.length === 0 ? (
                  <EmptyState title={t('admin.sales.topEmpty')} icon="utensils" />
                ) : (
                  <FavoriteMenus menus={sales.data.top_menus.slice(0, TOP_MENUS_ON_DASHBOARD)} />
                )}
              </View>
            </FadeRise>
          </View>
        </FadeSwap>
      )}
    </AdminPage>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0, gap: t.spacing.xs / 2 },
  flexShrink: { flexShrink: 1 },
  skeleton: { gap: t.spacing.xl },
  board: { gap: t.spacing.xxl },
  brief: { gap: t.spacing.sm },
  briefText: { maxWidth: t.layout.maxFormWidth },
  band: { gap: t.spacing.xl },
  metric: { gap: t.spacing.sm, minWidth: 0 },
  metricWide: { flex: 1, paddingRight: t.spacing.xl },
  metricDividerWide: {
    paddingLeft: t.spacing.xl,
    borderLeftWidth: t.layout.hairline,
    borderLeftColor: t.colors.border,
  },
  metricStacked: {
    paddingTop: t.spacing.xl,
    borderTopWidth: t.layout.hairline,
    borderTopColor: t.colors.border,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: t.spacing.sm,
    flexWrap: 'wrap',
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  live: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.xs,
    paddingHorizontal: t.spacing.sm,
    paddingVertical: t.spacing.xs / 2,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.successSoft,
  },
  liveDot: {
    width: t.spacing.sm,
    height: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.success,
  },
  columns: { gap: t.spacing.xxl },
  columnsWide: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xxl },
  section: { gap: t.spacing.md, minWidth: 0 },
  left: { flex: 2 },
  right: { flex: 1 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: t.spacing.md,
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  count: {
    minWidth: t.spacing.xl,
    height: t.spacing.xl,
    paddingHorizontal: t.spacing.sm,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  link: { paddingVertical: t.spacing.xs },
}));
