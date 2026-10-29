import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { EmptyState, ErrorState, Loading, Screen, Title } from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { type CanteenImpact, fetchCampusImpact, impactKeys, totalsOf } from './api';
import { StatTile } from './StatTile';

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

  return (
    <Screen>
      <Title subtitle={t('admin.subtitle')}>{t('admin.dashboardTitle')}</Title>
      {impact.isPending ? (
        <Loading />
      ) : impact.isError ? (
        <ErrorState message={rpcErrorText(t, impact.error)} onRetry={() => void impact.refetch()} />
      ) : !totals || totals.picked_up_orders === 0 ? (
        <EmptyState
          title={t('admin.dashboardEmptyTitle')}
          message={t('admin.dashboardEmptyMessage')}
        />
      ) : (
        <>
          <View style={styles.tiles}>
            <StatTile
              label={t('impact.portions')}
              value={formatCount(totals.portions_saved, i18n.language)}
              testID="campus-portions"
            />
            <StatTile
              label={t('admin.rupiahSaved')}
              value={formatRupiah(totals.rupiah_saved)}
              testID="campus-rupiah"
            />
            <StatTile
              label={t('impact.orders')}
              value={formatCount(totals.picked_up_orders, i18n.language)}
              testID="campus-orders"
            />
          </View>
          <Text style={styles.section} role="heading" aria-level={2}>
            {t('admin.perCanteen')}
          </Text>
          {impact.data.map((row) => (
            <View
              key={row.canteen_id}
              style={styles.row}
              accessible
              accessibilityLabel={t('admin.rowA11y', { canteen: row.canteen_name, ...parts(row) })}
              testID={`campus-row-${row.canteen_id}`}
            >
              <Text style={styles.rowTitle}>{row.canteen_name}</Text>
              <Text style={styles.muted}>{t('admin.rowLine', parts(row))}</Text>
            </View>
          ))}
          <Text style={styles.muted}>{t('impact.note')}</Text>
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  section: { ...t.type.title3, color: t.colors.text, marginTop: t.spacing.sm },
  row: {
    gap: 2,
    padding: t.spacing.md,
    borderRadius: t.radius.md,
    backgroundColor: t.colors.surface,
    borderWidth: 1,
    borderColor: t.colors.border,
  },
  rowTitle: { ...t.type.label, color: t.colors.text },
  muted: { ...t.type.caption, color: t.colors.textMuted },
}));
