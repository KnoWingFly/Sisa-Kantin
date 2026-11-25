import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, useWindowDimensions } from 'react-native';

import {
  AppText,
  Card,
  ErrorState,
  FadeRise,
  FadeSwap,
  SegmentedControl,
  SidePanel,
  Skeleton,
} from '@/components';
import { formatRupiah, formatTime } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { adminKeys, fetchSales, SALES_PERIODS, type SalesPeriod } from './api';
import { AdminPage } from './AdminPage';
import { CanteenLedger } from './sales/CanteenLedger';
import { CanteenSalesPanel } from './sales/CanteenSalesPanel';
import { summarize, type TopKind } from './sales/derive';
import { SalesMetrics } from './sales/SalesMetrics';
import { SalesSources } from './sales/SalesSources';

const BRIEF_KEYS = {
  '7d': 'admin.sales.brief7d',
  '30d': 'admin.sales.brief30d',
  all: 'admin.sales.briefAll',
} as const;

/**
 * Admin Penjualan (direction "Rapor Kampus"): one sentence for the period, a ruled band with the
 * three recorded figures and their definitions, the two-source composition, then the searchable
 * canteen ledger beside the menu rail on wide screens. A canteen opens in the rail from 1200px and
 * in the admin SidePanel below that, so the result of a tap is never off-screen. Every number comes
 * from `admin_canteen_sales`; a canteen without production logs says so instead of showing a false
 * zero, and the total is labelled as recorded sales, not profit.
 */
export function AdminSalesScreen() {
  const styles = useStyles();
  const theme = useTheme();
  const { t, i18n } = useTranslation();
  const { width } = useWindowDimensions();
  const rail = width >= theme.layout.adminBoardBreakpoint;
  const wideRows = rail
    ? width >= theme.layout.salesRailRowBreakpoint
    : width >= theme.layout.wideBreakpoint;
  const [period, setPeriod] = useState<SalesPeriod>('30d');
  const [canteenId, setCanteenId] = useState<string | null>(null);
  const [topKind, setTopKind] = useState<TopKind>('all');

  // Per-canteen rows always cover every canteen; only the top menus follow the selected one.
  const all = useQuery({
    queryKey: adminKeys.sales(null, period),
    queryFn: () => fetchSales(null, period),
  });
  const filtered = useQuery({
    queryKey: adminKeys.sales(canteenId, period),
    queryFn: () => fetchSales(canteenId, period),
    enabled: canteenId !== null,
  });

  const rows = all.data?.canteens ?? [];
  const summary = summarize(rows);
  const selected = canteenId ? (rows.find((row) => row.canteen_id === canteenId) ?? null) : null;
  const panelReport = selected ? filtered.data : all.data;
  const panelLoading = selected ? filtered.isPending : false;
  const panelError = selected ? filtered.error : null;

  function refresh() {
    void all.refetch();
    if (canteenId !== null) void filtered.refetch();
  }

  function selectCanteen(row: (typeof rows)[number]) {
    if (rail) {
      setCanteenId((current) => (current === row.canteen_id ? null : row.canteen_id));
      return;
    }
    setCanteenId(row.canteen_id);
  }

  function closePanel() {
    setCanteenId(null);
  }

  function retryPanel() {
    if (selected) void filtered.refetch();
    else void all.refetch();
  }

  const rescuePercent = Math.round(summary.rescueShare * 100);
  const updatedAt =
    all.dataUpdatedAt > 0
      ? t('admin.sales.updatedAt', {
          time: formatTime(new Date(all.dataUpdatedAt).toISOString(), i18n.language),
        })
      : null;
  const brief =
    summary.totalRevenue > 0
      ? t(BRIEF_KEYS[period], {
          count: summary.sellingCanteens,
          revenue: formatRupiah(summary.totalRevenue),
          percent: rescuePercent,
        })
      : t('admin.sales.briefEmpty');

  return (
    <AdminPage
      title={t('admin.sales.title')}
      subtitle={t('admin.sales.subtitle')}
      refreshing={all.isRefetching || (canteenId !== null && filtered.isRefetching)}
      onRefresh={refresh}
      action={
        <SegmentedControl
          label={t('admin.sales.periodLabel')}
          options={SALES_PERIODS.map((value) => ({
            value,
            label: t(`admin.sales.period.${value}`),
            testID: `sales-period-${value}`,
          }))}
          value={period}
          onChange={setPeriod}
        />
      }
    >
      {all.isPending ? (
        <View style={styles.skeleton}>
          <Skeleton height={64} radius="md" />
          <Skeleton height={136} radius="lg" />
          <Skeleton height={72} radius="md" />
          <Skeleton height={320} radius="lg" />
        </View>
      ) : all.isError ? (
        <ErrorState message={rpcErrorText(t, all.error)} onRetry={() => all.refetch()} />
      ) : (
        <FadeSwap swapKey={period}>
          <View style={styles.board}>
            <FadeRise index={0}>
              <View style={styles.brief}>
                <AppText variant="title1" role="heading" aria-level={2} style={styles.briefText}>
                  {brief}
                </AppText>
                <View style={styles.metaRow}>
                  {summary.silentCanteens > 0 ? (
                    <AppText variant="labelSm" color="textMuted">
                      {t('admin.sales.silentCanteens', { count: summary.silentCanteens })}
                    </AppText>
                  ) : null}
                  {summary.silentCanteens > 0 && updatedAt ? <View style={styles.metaDot} /> : null}
                  {updatedAt ? (
                    <AppText variant="labelSm" color="textMuted">
                      {updatedAt}
                    </AppText>
                  ) : null}
                </View>
              </View>
            </FadeRise>

            <FadeRise index={1}>
              <SalesMetrics summary={summary} />
            </FadeRise>

            <FadeRise index={2}>
              <SalesSources summary={summary} />
            </FadeRise>

            <FadeRise index={3}>
              <View style={[styles.columns, rail ? styles.columnsRail : null]}>
                <View style={styles.ledgerColumn}>
                  <CanteenLedger
                    rows={rows}
                    campusTotal={summary.totalRevenue}
                    selectedId={selected?.canteen_id ?? null}
                    wideRows={wideRows}
                    onSelect={selectCanteen}
                  />
                </View>

                {rail ? (
                  <View style={styles.railColumn}>
                    <Card padding="xl">
                      <CanteenSalesPanel
                        variant="rail"
                        canteen={selected}
                        summary={summary}
                        report={panelReport}
                        loading={panelLoading}
                        error={panelError}
                        onRetry={retryPanel}
                        kind={topKind}
                        onKindChange={setTopKind}
                        onShowCampus={() => setCanteenId(null)}
                      />
                    </Card>
                  </View>
                ) : null}
              </View>
            </FadeRise>

            {!rail ? (
              <FadeRise index={3}>
                <Card padding="xl">
                  <CanteenSalesPanel
                    variant="rail"
                    canteen={null}
                    summary={summary}
                    report={all.data}
                    loading={false}
                    error={null}
                    onRetry={() => all.refetch()}
                    kind={topKind}
                    onKindChange={setTopKind}
                  />
                </Card>
              </FadeRise>
            ) : null}
          </View>
        </FadeSwap>
      )}

      <SidePanel
        visible={!rail && selected !== null}
        title={selected?.name ?? ''}
        subtitle={
          selected
            ? t('admin.sales.panelSubtitle', { period: t(`admin.sales.period.${period}`) })
            : undefined
        }
        eyebrow={t('admin.sales.panelEyebrow')}
        onClose={closePanel}
        testID="sales-canteen-panel"
      >
        {selected ? (
          <CanteenSalesPanel
            variant="panel"
            canteen={selected}
            summary={summary}
            report={panelReport}
            loading={panelLoading}
            error={panelError}
            onRetry={retryPanel}
            kind={topKind}
            onKindChange={setTopKind}
          />
        ) : null}
      </SidePanel>
    </AdminPage>
  );
}

const useStyles = makeStyles((t) => ({
  skeleton: { gap: t.spacing.xl },
  board: { gap: t.spacing.xxl },
  brief: { gap: t.spacing.sm },
  briefText: { maxWidth: t.layout.maxFormWidth },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: t.spacing.sm,
    flexWrap: 'wrap',
  },
  metaDot: {
    width: t.spacing.xs,
    height: t.spacing.xs,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.borderInput,
  },
  columns: { gap: t.spacing.xxl },
  columnsRail: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.xxl },
  ledgerColumn: { flex: 1, minWidth: 0 },
  railColumn: { width: t.layout.salesRailWidth, flexShrink: 0 },
}));
