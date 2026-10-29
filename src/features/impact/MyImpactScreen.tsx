import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  AppText,
  CountUp,
  EmptyState,
  ErrorState,
  HeroCard,
  Icon,
  Loading,
  Screen,
  ScreenHeader,
  StatTile,
} from '@/components';
import { formatCount, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles } from '@/theme';

import { fetchMyImpact, impactKeys } from './api';

/** Leaves drawn in the visual; more portions show as "+N". */
export const IMPACT_ICON_MAX = 12;

export function MyImpactScreen() {
  const styles = useStyles();
  const { t, i18n } = useTranslation();
  const impact = useQuery({ queryKey: impactKeys.mine, queryFn: fetchMyImpact });
  const count = (value: number) => formatCount(value, i18n.language);

  return (
    <Screen width="form" refreshing={impact.isRefetching} onRefresh={() => void impact.refetch()}>
      <ScreenHeader title={t('impact.title')} subtitle={t('impact.subtitle')} />
      {impact.isPending ? (
        <Loading />
      ) : impact.isError ? (
        <ErrorState message={rpcErrorText(t, impact.error)} onRetry={() => void impact.refetch()} />
      ) : impact.data.picked_up_orders === 0 ? (
        <EmptyState
          icon="leaf"
          title={t('impact.emptyTitle')}
          message={t('impact.emptyMessage')}
          action={{ label: t('orders.browse'), onPress: () => router.navigate('/student') }}
        />
      ) : (
        <>
          <HeroCard>
            <AppText variant="bodyStrong" color="onHeroMuted">
              {t('impact.portions')}
            </AppText>
            <CountUp
              value={impact.data.portions_saved}
              format={count}
              color="onHero"
              testID="impact-portions"
            />
            <View
              style={styles.leaves}
              accessible
              accessibilityLabel={t('impact.visualA11y', { count: impact.data.portions_saved })}
            >
              {Array.from(
                { length: Math.min(impact.data.portions_saved, IMPACT_ICON_MAX) },
                (_, index) => (
                  <Icon key={index} name="leaf" color="onHero" size="lg" />
                ),
              )}
              {impact.data.portions_saved > IMPACT_ICON_MAX ? (
                <AppText variant="bodyStrong" color="onHero">
                  {`+${count(impact.data.portions_saved - IMPACT_ICON_MAX)}`}
                </AppText>
              ) : null}
            </View>
            <View style={styles.divider} />
            <AppText variant="bodyStrong" color="onHeroMuted">
              {t('impact.rupiah')}
            </AppText>
            <CountUp
              value={impact.data.rupiah_saved}
              format={formatRupiah}
              color="onHero"
              testID="impact-rupiah"
            />
          </HeroCard>
          <StatTile
            label={t('impact.orders')}
            value={count(impact.data.picked_up_orders)}
            icon="ticket"
            testID="impact-orders"
          />
          <AppText variant="title3">{t('impact.cheer')}</AppText>
          <AppText variant="caption" color="textMuted">
            {t('impact.note')}
          </AppText>
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  leaves: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: t.spacing.xs },
  divider: {
    height: t.layout.hairline,
    backgroundColor: t.colors.onHeroMuted,
    opacity: t.opacity.faint,
    marginVertical: t.spacing.sm,
  },
}));
