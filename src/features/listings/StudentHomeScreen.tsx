import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';

import {
  AppText,
  Avatar,
  Chip,
  EmptyState,
  ErrorState,
  FadeIn,
  FloatingSummaryCard,
  HeroBand,
  Icon,
  Screen,
  SkeletonCard,
  StatusChip,
  Skeleton,
} from '@/components';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useSession } from '@/features/auth/SessionProvider';
import { fetchMyImpact, impactKeys } from '@/features/impact/api';
import { campus } from '@/config/campus';
import { useNow } from '@/hooks/useNow';
import { formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { fetchActiveListings, fetchCanteens, listingKeys, type Listing } from './api';
import { ListingCard } from './ListingCard';
import { useListingRealtime } from './useListingRealtime';

/** Columns for the offer grid at a given content width (phone 1, tablet 2, desktop 3). */
export function gridColumns(width: number, minCardWidth: number, gap = 0): number {
  if (width <= 0) return 1;
  return Math.max(1, Math.min(3, Math.floor((width + gap) / (minCardWidth + gap))));
}

/** Listings that end within `minutes` from `nowMs` (the "Segera berakhir" chip). */
export function endingSoon(listings: Listing[], nowMs: number, minutes: number): Listing[] {
  const limit = nowMs + minutes * 60_000;
  return listings.filter((l) => new Date(l.pickup_deadline).getTime() <= limit);
}

type Filter = { kind: 'all' } | { kind: 'soon' } | { kind: 'canteen'; id: string };

export function StudentHomeScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { profile } = useSession();
  const [filter, setFilter] = useState<Filter>({ kind: 'all' });
  const [gridWidth, setGridWidth] = useState(0);
  const now = useNow(30_000);
  useListingRealtime();

  const canteens = useQuery({ queryKey: ['canteens'], queryFn: fetchCanteens });
  const impact = useQuery({ queryKey: impactKeys.mine, queryFn: fetchMyImpact });
  const canteenId = filter.kind === 'canteen' ? filter.id : null;
  const listings = useQuery({
    queryKey: listingKeys.active(canteenId),
    queryFn: () => fetchActiveListings(canteenId),
    // Countdowns tick locally; refetch now and then to drop overdue listings.
    refetchInterval: 60_000,
  });

  const [availableOnly, setAvailableOnly] = useState(false);
  const filtered =
    filter.kind === 'soon' && listings.data
      ? endingSoon(listings.data, now, theme.layout.endingSoonMinutes)
      : (listings.data ?? []);
  // Sold-out offers stay visible (greyed) but sink to the end; "Masih tersedia" hides them.
  const shown = filtered
    .filter((l) => !availableOnly || l.quantity_available > 0)
    .sort((a, b) => Number(a.quantity_available === 0) - Number(b.quantity_available === 0));

  const availableColumns = gridColumns(
    gridWidth,
    theme.layout.listingCardMin,
    theme.spacing.lg,
  );
  const columns = shown.length > 0 ? Math.min(availableColumns, shown.length) : availableColumns;
  const cardWidth =
    gridWidth > 0
      ? Math.min(
          (gridWidth - theme.spacing.lg * (columns - 1)) / columns,
          theme.layout.listingCardMax,
        )
      : undefined;
  const onGridLayout = (event: LayoutChangeEvent) => setGridWidth(event.nativeEvent.layout.width);
  const firstName = profile?.display_name.trim().split(/\s+/)[0] ?? '';
  const isSelected = (f: Filter) =>
    f.kind === filter.kind &&
    (f.kind !== 'canteen' || (filter.kind === 'canteen' && f.id === filter.id));

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={listings.isRefetching}
      onRefresh={() => {
        void listings.refetch();
        void impact.refetch();
      }}
    >
      <HeroBand bottom="huge">
        <View style={styles.headRow}>
          <View style={styles.flex}>
            <AppText variant="titleLg" color="onHero" role="heading" aria-level={1}>
              {firstName ? t('student.greetingHello', { name: firstName }) : t('nav.home')}
            </AppText>
            <View style={styles.campusRow}>
              <Icon name="map-pin" size="sm" color="onHeroMuted" />
              <AppText variant="labelMd" color="onHeroMuted">
                {t('student.campusLabel', { campus: campus.shortName })}
              </AppText>
            </View>
          </View>
          <NotificationBell tone="hero" />
          {profile ? (
            <Pressable
              onPress={() => router.navigate('/student/settings')}
              accessibilityRole="link"
              accessibilityLabel={t('student.avatarA11y', { name: profile.display_name })}
            >
              <Avatar name={profile.display_name} onHero />
            </Pressable>
          ) : null}
        </View>
      </HeroBand>

      <View style={styles.body}>
        <FloatingSummaryCard style={styles.summary} testID="home-summary">
          <View style={styles.summaryHead}>
            <AppText variant="labelMd" color="textMuted" style={styles.flex}>
              {t('student.savedTitle')}
            </AppText>
            <Icon name="trending-up" size="lg" color="success" />
          </View>
          {impact.isPending ? (
            <Skeleton height={theme.spacing.xxl} width="60%" />
          ) : impact.isError || impact.data.picked_up_orders === 0 ? (
            <AppText variant="bodyMedium" color="textMuted">
              {t('student.savedEmpty')}
            </AppText>
          ) : (
            <View style={styles.amountRow}>
              <AppText variant="metricLg" color="success" testID="home-saved">
                {formatRupiah(impact.data.rupiah_saved)}
              </AppText>
              <StatusChip
                tone="success"
                icon="leaf"
                label={t('student.savedChip', { count: impact.data.portions_saved })}
              />
            </View>
          )}
        </FloatingSummaryCard>

        <View style={styles.sectionHead}>
          <AppText variant="titleMd" role="heading" aria-level={2} style={styles.flex}>
            {t('student.availableTitle')}
          </AppText>
          {
            <Pressable
              onPress={() => setFilter({ kind: 'all' })}
              accessibilityRole="button"
              accessibilityLabel={t('student.seeAll')}
            >
              <AppText variant="labelMd" color="primaryText">
                {t('student.seeAll')}
              </AppText>
            </Pressable>
          }
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
          contentContainerStyle={styles.chips}
          accessibilityRole="radiogroup"
          accessibilityLabel={t('listings.filterLabel')}
        >
          <Chip
            label={t('listings.filterAllShort')}
            role="radio"
            selected={isSelected({ kind: 'all' })}
            onPress={() => setFilter({ kind: 'all' })}
            testID="filter-all"
          />
          {(canteens.data ?? []).map((c) => (
            <Chip
              key={c.id}
              label={c.name}
              role="radio"
              selected={isSelected({ kind: 'canteen', id: c.id })}
              onPress={() => setFilter({ kind: 'canteen', id: c.id })}
              testID={`filter-${c.id}`}
            />
          ))}
          <Chip
            label={t('student.filterEndingSoon')}
            icon="timer"
            tone="urgency"
            role="radio"
            selected={isSelected({ kind: 'soon' })}
            onPress={() => setFilter({ kind: 'soon' })}
            testID="filter-soon"
          />
          <Chip
            label={t('student.filterAvailable')}
            icon="circle-check"
            role="checkbox"
            selected={availableOnly}
            onPress={() => setAvailableOnly((v) => !v)}
            testID="filter-available"
          />
        </ScrollView>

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
          ) : shown.length === 0 ? (
            <View style={styles.full}>
              <EmptyState
                icon="utensils"
                title={t('student.homeEmptyTitle')}
                message={t('student.homeEmptyMessage')}
                action={{ label: t('common.refresh'), onPress: () => void listings.refetch() }}
              />
            </View>
          ) : (
            shown.map((listing, index) => (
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
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  body: { paddingHorizontal: t.layout.gutter, paddingBottom: t.spacing.xl, gap: t.spacing.lg },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  campusRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  summary: { marginTop: -(t.spacing.xl + t.spacing.md), gap: t.spacing.sm },
  summaryHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: t.spacing.sm,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  chipScroll: { marginHorizontal: -t.layout.gutter, flexGrow: 0 },
  chips: {
    gap: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    paddingHorizontal: t.layout.gutter,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: t.spacing.lg },
  cell: { width: '100%' },
  full: { width: '100%' },
}));
