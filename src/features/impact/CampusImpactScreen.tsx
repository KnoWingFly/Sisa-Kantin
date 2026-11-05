import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  Card,
  EmptyState,
  ErrorState,
  FadeRise,
  Loading,
  Screen,
  ScreenHeader,
  StatTile,
} from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { type CanteenImpact, fetchCampusImpact, impactKeys, totalsOf } from './api';

/** Admin dashboard: campus totals and a per-canteen breakdown. */
export function CampusImpactScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const impact = useQuery({ queryKey: impactKeys.campus, queryFn: fetchCampusImpact });
  const totals = impact.data ? totalsOf(impact.data) : null;
  // Pluralised per count ("1 portion", "2 portions"); numbers formatted per language.
  const parts = (row: CanteenImpact) => ({
    portions: t('admin.rowPortions', {
      count: row.portions_saved,
      formatted: formatCount(row.portions_saved, i18n.language),
    }),
    rupiah: formatRupiah(row.rupiah_saved),
    orders: t('admin.rowOrders', {
      count: row.picked_up_orders,
      formatted: formatCount(row.picked_up_orders, i18n.language),
    }),
  });
  const most = Math.max(1, ...(impact.data ?? []).map((row) => row.portions_saved));

  return (
    <Screen refreshing={impact.isRefetching} onRefresh={() => void impact.refetch()}>
      <ScreenHeader title={t('admin.dashboardTitle')} subtitle={t('admin.subtitle')} />
      {impact.isPending ? (
        <Loading />
      ) : impact.isError ? (
        <ErrorState message={rpcErrorText(t, impact.error)} onRetry={() => impact.refetch()} />
      ) : !totals || totals.picked_up_orders === 0 ? (
        <EmptyState
          icon="chart-column"
          title={t('admin.dashboardEmptyTitle')}
          message={t('admin.dashboardEmptyMessage')}
        />
      ) : (
        <>
          <View style={styles.tiles}>
            <StatTile
              label={t('impact.portions')}
              value={formatCount(totals.portions_saved, i18n.language)}
              icon="leaf"
              testID="campus-portions"
            />
            <StatTile
              label={t('admin.rupiahSaved')}
              value={formatRupiah(totals.rupiah_saved)}
              icon="wallet"
              testID="campus-rupiah"
            />
            <StatTile
              label={t('impact.orders')}
              value={formatCount(totals.picked_up_orders, i18n.language)}
              icon="ticket"
              testID="campus-orders"
            />
          </View>
          <AppText variant="title2" role="heading" aria-level={2}>
            {t('admin.perCanteen')}
          </AppText>
          <Card>
            {impact.data.map((row, index) => (
              <FadeRise key={row.canteen_id} index={index}>
                <View
                  style={styles.row}
                  accessible
                  accessibilityLabel={t('admin.rowA11y', {
                    canteen: row.canteen_name,
                    ...parts(row),
                  })}
                  testID={`campus-row-${row.canteen_id}`}
                >
                  <View style={styles.rowText}>
                    <AppText variant="bodyStrong" style={styles.flex} numberOfLines={2}>
                      {row.canteen_name}
                    </AppText>
                    <AppText variant="caption" color="textMuted">
                      {t('admin.rowLine', parts(row))}
                    </AppText>
                  </View>
                  {/* A simple bar (Views, no chart library): portions relative to the top canteen. */}
                  <View style={styles.track}>
                    <View
                      style={[styles.fill, { width: `${(row.portions_saved / most) * 100}%` }]}
                    />
                  </View>
                </View>
              </FadeRise>
            ))}
          </Card>
          <AppText variant="caption" color="textMuted">
            {t('impact.note')}
          </AppText>
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1, minWidth: 0 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.md },
  row: { gap: t.spacing.sm, paddingVertical: t.spacing.sm },
  rowText: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: t.spacing.sm },
  track: {
    height: t.spacing.md,
    borderRadius: t.radius.pill,
    backgroundColor: t.colors.surfaceAlt,
    overflow: 'hidden',
  },
  fill: { height: '100%', borderRadius: t.radius.pill, backgroundColor: t.colors.primary },
}));
