import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type LayoutChangeEvent } from 'react-native';

import {
  AppText,
  EmptyState,
  ErrorState,
  FadeIn,
  HeroCard,
  Icon,
  ScreenHeader,
  Screen,
  SkeletonCard,
} from '@/components';
import { useSession } from '@/features/auth/SessionProvider';
import { fetchMyImpact, impactKeys } from '@/features/impact/api';
import { formatCount, formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { fetchActiveListings, fetchCanteens, listingKeys } from './api';
import { CanteenFilter } from './CanteenFilter';
import { ListingCard } from './ListingCard';
import { useListingRealtime } from './useListingRealtime';

/** Columns for the offer grid at a given content width (phone 1, tablet 2, desktop 3). */
export function gridColumns(width: number, minCardWidth: number): number {
  return Math.max(1, Math.min(3, Math.floor(width / minCardWidth)));
}

export function StudentHomeScreen() {
  const { t, i18n } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { profile } = useSession();
  const [canteenId, setCanteenId] = useState<string | null>(null);
  const [gridWidth, setGridWidth] = useState(0);
  useListingRealtime();

  const canteens = useQuery({ queryKey: ['canteens'], queryFn: fetchCanteens });
  const impact = useQuery({ queryKey: impactKeys.mine, queryFn: fetchMyImpact });
  const listings = useQuery({
    queryKey: listingKeys.active(canteenId),
    queryFn: () => fetchActiveListings(canteenId),
    // Countdowns tick locally; refetch now and then to drop overdue listings.
    refetchInterval: 60_000,
  });

  const columns = gridColumns(gridWidth, theme.layout.listingCardMin);
  const cardWidth =
    gridWidth > 0 ? (gridWidth - theme.spacing.lg * (columns - 1)) / columns : undefined;
  const onGridLayout = (event: LayoutChangeEvent) => setGridWidth(event.nativeEvent.layout.width);

  return (
    <Screen
      refreshing={listings.isRefetching}
      onRefresh={() => {
        void listings.refetch();
        void impact.refetch();
      }}
    >
      <ScreenHeader
        title={t('student.homeTitle')}
        subtitle={profile ? t('student.greeting', { name: profile.display_name }) : undefined}
      />

      <HeroCard testID="home-hero">
        <View style={styles.heroRow}>
          <View style={styles.heroIcon}>
            <Icon name="leaf" color="heroFrom" />
          </View>
          <AppText variant="bodyStrong" color="onHeroMuted" style={styles.flex}>
            {t('student.heroTitle')}
          </AppText>
        </View>
        {impact.data && impact.data.picked_up_orders > 0 ? (
          <View style={styles.heroNumbers}>
            <AppText variant="display" color="onHero">
              {t('student.heroPortions', {
                count: impact.data.portions_saved,
                value: formatCount(impact.data.portions_saved, i18n.language),
              })}
            </AppText>
            <AppText variant="bodyStrong" color="onHeroMuted">
              {t('student.heroRupiah', { amount: formatRupiah(impact.data.rupiah_saved) })}
            </AppText>
          </View>
        ) : (
          <AppText variant="title3" color="onHero">
            {t('student.heroEmpty')}
          </AppText>
        )}
      </HeroCard>

      {canteens.data && canteens.data.length > 1 ? (
        <CanteenFilter canteens={canteens.data} selected={canteenId} onSelect={setCanteenId} />
      ) : null}

      <View onLayout={onGridLayout} style={styles.grid} testID="listing-grid">
        {listings.isPending ? (
          Array.from({ length: Math.max(columns, 2) }, (_, index) => (
            <View key={index} style={[styles.cell, cardWidth ? { width: cardWidth } : null]}>
              <SkeletonCard />
            </View>
          ))
        ) : listings.isError ? (
          <View style={styles.full}>
            <ErrorState
              message={rpcErrorText(t, listings.error)}
              onRetry={() => void listings.refetch()}
            />
          </View>
        ) : listings.data.length === 0 ? (
          <View style={styles.full}>
            <EmptyState
              icon="utensils"
              title={t('student.homeEmptyTitle')}
              message={t('student.homeEmptyMessage')}
              action={{ label: t('common.refresh'), onPress: () => void listings.refetch() }}
            />
          </View>
        ) : (
          listings.data.map((listing, index) => (
            <FadeIn
              key={listing.id}
              index={index}
              style={[styles.cell, cardWidth ? { width: cardWidth } : null]}
            >
              <ListingCard listing={listing} />
            </FadeIn>
          ))
        )}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  heroIcon: {
    width: t.spacing.xxl,
    height: t.spacing.xxl,
    borderRadius: t.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.onHero,
  },
  heroNumbers: { gap: t.spacing.xs },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.lg },
  cell: { width: '100%' },
  full: { width: '100%' },
}));
