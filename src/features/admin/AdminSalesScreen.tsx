import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Button,
  Card,
  DataTable,
  EmptyState,
  ErrorState,
  Icon,
  Loading,
  SegmentedControl,
  StatusChip,
  type DataColumn,
} from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { adminKeys, fetchSales, SALES_PERIODS, type SalesCanteen, type SalesPeriod } from './api';
import { AdminPage } from './AdminPage';
import { TopMenusCard } from './TopMenusCard';

const MIN_BAR_PERCENT = 2;

/** Penjualan: revenue, portions and orders per canteen, plus the top menus (picked-up orders only). */
export function AdminSalesScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const [period, setPeriod] = useState<SalesPeriod>('30d');
  const [canteenId, setCanteenId] = useState<string | null>(null);
  const [topKind, setTopKind] = useState<'all' | 'rescue'>('all');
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
  const top = canteenId === null ? all : filtered;
  const rows = all.data?.canteens ?? [];
  const totalOf = (r: SalesCanteen) => r.revenue + (r.has_logs ? r.logged_revenue : 0);
  const most = Math.max(1, ...rows.map(totalOf));
  const selected = rows.find((r) => r.canteen_id === canteenId) ?? null;

  const name = (row: SalesCanteen) => (
    <View style={styles.nameCell}>
      <View style={styles.nameRow}>
        <AppText variant="bodyStrong" numberOfLines={1} style={styles.flex}>
          {row.name}
        </AppText>
        {row.canteen_id === canteenId ? (
          <StatusChip label={t('admin.sales.selected')} tone="primary" icon="check" />
        ) : null}
      </View>
      <View style={styles.track}>
        <View
          style={[
            styles.fill,
            { width: `${Math.max(MIN_BAR_PERCENT, (totalOf(row) / most) * 100)}%` },
          ]}
        />
      </View>
    </View>
  );
  const regular = (r: SalesCanteen) =>
    r.has_logs ? (
      <View style={styles.cellEnd}>
        <AppText variant="bodyStrong">{formatRupiah(r.logged_revenue)}</AppText>
        <AppText variant="labelSm" color="textMuted">
          {t('admin.sales.portionsShort', {
            count: r.logged_portions,
            value: formatCount(r.logged_portions, i18n.language),
          })}
        </AppText>
      </View>
    ) : (
      <AppText variant="labelSm" color="textMuted">
        {t('admin.sales.noLogs')}
      </AppText>
    );
  const rescue = (r: SalesCanteen) => (
    <View style={styles.cellEnd}>
      <AppText variant="bodyStrong">{formatRupiah(r.revenue)}</AppText>
      <AppText variant="labelSm" color="textMuted">
        {t('admin.sales.rescueMeta', {
          portions: formatCount(r.portions, i18n.language),
          orders: formatCount(r.orders, i18n.language),
        })}
      </AppText>
    </View>
  );
  const total = (r: SalesCanteen) => (
    <View style={styles.cellEnd}>
      <AppText variant="bodyStrong">{formatRupiah(totalOf(r))}</AppText>
      {r.has_logs ? null : (
        <AppText variant="labelSm" color="textMuted">
          {t('admin.sales.totalRescueOnly')}
        </AppText>
      )}
    </View>
  );
  const columns: DataColumn<SalesCanteen>[] = [
    { key: 'name', header: t('admin.sales.colCanteen'), flex: 2.2, render: name },
    {
      key: 'regular',
      header: t('admin.sales.colRegular'),
      align: 'end',
      flex: 1.3,
      render: regular,
    },
    { key: 'rescue', header: t('admin.sales.colRescue'), align: 'end', flex: 1.3, render: rescue },
    { key: 'total', header: t('admin.sales.colTotal'), align: 'end', flex: 1.2, render: total },
  ];

  return (
    <AdminPage
      title={t('admin.sales.title')}
      subtitle={t('admin.sales.subtitle')}
      refreshing={all.isRefetching}
      onRefresh={() => void all.refetch()}
      action={
        <SegmentedControl
          label={t('admin.sales.periodLabel')}
          options={SALES_PERIODS.map((p) => ({
            value: p,
            label: t(`admin.sales.period.${p}`),
            testID: `sales-period-${p}`,
          }))}
          value={period}
          onChange={setPeriod}
        />
      }
    >
      <Card tone="soft">
        <View style={styles.note}>
          <Icon name="info" size="md" color="primaryText" />
          <AppText variant="labelMd" style={styles.flex}>
            {t('admin.sales.pickedOnly')}
          </AppText>
        </View>
      </Card>
      {all.isPending ? (
        <Loading />
      ) : all.isError ? (
        <ErrorState message={rpcErrorText(t, all.error)} onRetry={() => void all.refetch()} />
      ) : (
        <>
          <View style={styles.section}>
            <AppText variant="titleLg" role="heading">
              {t('admin.sales.perCanteen')}
            </AppText>
            <AppText variant="labelMd" color="textMuted">
              {t('admin.sales.perCanteenHint')}
            </AppText>
            <DataTable
              columns={columns}
              rows={rows}
              rowKey={(r) => r.canteen_id}
              onRowPress={(r) =>
                setCanteenId((current) => (current === r.canteen_id ? null : r.canteen_id))
              }
              rowLabel={(r) =>
                t('admin.sales.rowA11y', { name: r.name, revenue: formatRupiah(totalOf(r)) })
              }
              isDimmed={(r) => !r.is_active}
              renderStacked={(r) => (
                <View style={styles.stacked}>
                  {name(r)}
                  <View style={styles.stackedMeta}>
                    <AppText variant="labelSm" color="textMuted">
                      {t('admin.sales.colRegular')}
                    </AppText>
                    {regular(r)}
                  </View>
                  <View style={styles.stackedMeta}>
                    <AppText variant="labelSm" color="textMuted">
                      {t('admin.sales.colRescue')}
                    </AppText>
                    {rescue(r)}
                  </View>
                  <View style={styles.stackedMeta}>
                    <AppText variant="labelSm" color="textMuted">
                      {t('admin.sales.colTotal')}
                    </AppText>
                    {total(r)}
                  </View>
                </View>
              )}
              empty={
                rows.length === 0 ? (
                  <EmptyState title={t('admin.sales.empty')} icon="store" />
                ) : undefined
              }
              testID="sales-table"
            />
          </View>
          <View style={styles.section}>
            <View style={styles.topHead}>
              <View style={styles.flex}>
                <AppText variant="titleLg" role="heading">
                  {t('admin.sales.topTitle')}
                </AppText>
                <AppText variant="labelMd" color="textMuted">
                  {selected
                    ? t('admin.sales.topFor', { name: selected.name })
                    : t('admin.sales.topAll')}
                </AppText>
              </View>
              {selected ? (
                <Button
                  label={t('admin.sales.clearFilter')}
                  variant="secondary"
                  size="compact"
                  onPress={() => setCanteenId(null)}
                />
              ) : null}
            </View>
            <SegmentedControl
              label={t('admin.sales.topKindLabel')}
              options={[
                { value: 'all', label: t('admin.sales.topKindAll'), testID: 'sales-top-all' },
                {
                  value: 'rescue',
                  label: t('admin.sales.topKindRescue'),
                  testID: 'sales-top-rescue',
                },
              ]}
              value={topKind}
              onChange={setTopKind}
            />
            {top.isPending ? (
              <Loading />
            ) : top.isError ? (
              <ErrorState message={rpcErrorText(t, top.error)} onRetry={() => void top.refetch()} />
            ) : (
              <TopMenusCard
                menus={topKind === 'all' ? top.data.top_menus_all : top.data.top_menus}
              />
            )}
          </View>
        </>
      )}
    </AdminPage>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  note: { flexDirection: 'row', alignItems: 'flex-start', gap: t.spacing.sm },
  section: { gap: t.spacing.md },
  nameCell: { gap: t.spacing.sm, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  track: {
    height: t.layout.salesBar,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: t.radius.pill, backgroundColor: t.colors.primaryBright },
  stacked: { gap: t.spacing.sm },
  cellEnd: { alignItems: 'flex-end' },
  stackedMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: t.spacing.sm,
  },
  topHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
}));
