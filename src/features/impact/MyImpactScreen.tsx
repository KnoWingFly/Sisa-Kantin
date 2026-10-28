import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { StyleSheet, Text, View } from 'react-native';

import { EmptyState, ErrorState, Loading, Screen, Title } from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { colors, spacing, typography } from '@/theme';

import { fetchMyImpact, impactKeys } from './api';
import { StatTile } from './StatTile';

export function MyImpactScreen() {
  const { t, i18n } = useTranslation();
  const impact = useQuery({ queryKey: impactKeys.mine, queryFn: fetchMyImpact });

  return (
    <Screen>
      <Title subtitle={t('impact.subtitle')}>{t('impact.title')}</Title>
      {impact.isPending ? (
        <Loading />
      ) : impact.isError ? (
        <ErrorState message={rpcErrorText(t, impact.error)} onRetry={() => void impact.refetch()} />
      ) : impact.data.picked_up_orders === 0 ? (
        <EmptyState title={t('impact.emptyTitle')} message={t('impact.emptyMessage')} />
      ) : (
        <>
          <View style={styles.tiles}>
            <StatTile
              label={t('impact.portions')}
              value={formatCount(impact.data.portions_saved, i18n.language)}
              testID="impact-portions"
            />
            <StatTile
              label={t('impact.rupiah')}
              value={formatRupiah(impact.data.rupiah_saved)}
              testID="impact-rupiah"
            />
            <StatTile
              label={t('impact.orders')}
              value={formatCount(impact.data.picked_up_orders, i18n.language)}
              testID="impact-orders"
            />
          </View>
          <Text style={styles.note}>{t('impact.note')}</Text>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  note: { ...typography.caption, color: colors.textMuted },
});
