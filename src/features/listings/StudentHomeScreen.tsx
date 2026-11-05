import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';

import {
  AppText,
  Avatar,
  Button,
  Card,
  Chip,
  CountUp,
  EmptyState,
  ErrorState,
  FadeRise,
  FadeSwap,
  FloatingSummaryCard,
  Icon,
  PressableScale,
  Screen,
  SkeletonCard,
  StatusChip,
  Skeleton,
} from '@/components';
import { categoryLabel } from '@/features/canteen/CategoryPicker';
import {
  fetchDefaultCategories,
  SEARCH_MIN_LENGTH,
  SEARCH_PAGE,
  searchCanteens,
  studentCanteenKeys,
  type SearchFilters,
} from '@/features/canteens/api';
import { CanteenResultRow } from '@/features/canteens/CanteenResultRow';
import { SearchField } from '@/features/canteens/SearchField';
import { NotificationBell } from '@/features/notifications/NotificationBell';
import { useSession } from '@/features/auth/SessionProvider';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { fetchMyImpact, impactKeys } from '@/features/impact/api';
import { campus } from '@/config/campus';
import { useNow } from '@/hooks/useNow';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { formatRupiah } from '@/lib/format';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { fetchActiveListings, listingKeys, type Listing } from './api';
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

type Filter = 'all' | 'soon';

/** Wait this long after the last keystroke before searching. */
const SEARCH_DEBOUNCE_MS = 300;

export function StudentHomeScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { breakpoint } = useBreakpoint();
  const { profile } = useSession();
  const [filter, setFilter] = useState<Filter>('all');
  // Canteen search (Beranda stays mounted under pushed screens, so these survive going back).
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [gridWidth, setGridWidth] = useState(0);
  const now = useNow(30_000);
  useListingRealtime();

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [query]);
  const q = debounced.length >= SEARCH_MIN_LENGTH ? debounced : '';
  const searching = q !== '' || favoritesOnly || categoryId !== null;
  const filters: SearchFilters = { q, categoryId, favoritesOnly };
  const clearSearch = () => {
    setQuery('');
    setDebounced('');
    setFavoritesOnly(false);
    setCategoryId(null);
  };

  const categories = useQuery({
    queryKey: studentCanteenKeys.defaultCategories,
    queryFn: fetchDefaultCategories,
    staleTime: Infinity,
  });
  const results = useInfiniteQuery({
    queryKey: studentCanteenKeys.search(filters),
    queryFn: ({ pageParam }) => searchCanteens(filters, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.length < SEARCH_PAGE ? undefined : pages.length * SEARCH_PAGE,
    placeholderData: keepPreviousData,
  });
  const canteenRows = results.data?.pages.flat() ?? [];
  const loadMoreCanteens = () => {
    if (results.hasNextPage && !results.isFetchingNextPage) void results.fetchNextPage();
  };

  const impact = useQuery({ queryKey: impactKeys.mine, queryFn: fetchMyImpact });
  const listings = useQuery({
    queryKey: listingKeys.active(null),
    queryFn: () => fetchActiveListings(null),
    // Countdowns tick locally; refetch now and then to drop overdue listings.
    refetchInterval: 60_000,
  });

  const [availableOnly, setAvailableOnly] = useState(false);
  const filtered =
    filter === 'soon' && listings.data
      ? endingSoon(listings.data, now, theme.layout.endingSoonMinutes)
      : (listings.data ?? []);
  // Sold-out offers stay visible (greyed) but sink to the end; "Masih tersedia" hides them.
  const shown = filtered
    .filter((l) => !availableOnly || l.quantity_available > 0)
    .sort((a, b) => Number(a.quantity_available === 0) - Number(b.quantity_available === 0));

  const availableColumns = gridColumns(gridWidth, theme.layout.listingCardMin, theme.spacing.lg);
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

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={listings.isRefetching}
      onRefresh={() => {
        void listings.refetch();
        void impact.refetch();
        void results.refetch();
      }}
      onEndReached={loadMoreCanteens}
    >
      <StudentPageHeader
        title={firstName ? t('student.greetingHello', { name: firstName }) : t('nav.home')}
        documentTitle={t('nav.home')}
        subtitle={t('student.campusLabel', { campus: campus.shortName })}
        bottom={breakpoint === 'desktop' ? 'lg' : 'huge'}
        action={
          <View style={styles.headerActions}>
            <NotificationBell tone={breakpoint === 'phone' ? 'hero' : 'neutral'} />
            {profile ? (
              <PressableScale
                onPress={() => router.navigate('/student/settings')}
                accessibilityRole="link"
                accessibilityLabel={t('student.avatarA11y', { name: profile.display_name })}
              >
                <Avatar name={profile.display_name} onHero={breakpoint === 'phone'} />
              </PressableScale>
            ) : null}
          </View>
        }
      />

      <View style={styles.body}>
        <FloatingSummaryCard
          style={[styles.summary, breakpoint !== 'phone' ? styles.summaryWide : null]}
          testID="home-summary"
        >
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
              <CountUp
                value={impact.data.rupiah_saved}
                format={formatRupiah}
                variant="metricLg"
                color="success"
                testID="home-saved"
              />
              <StatusChip
                tone="success"
                icon="leaf"
                label={t('student.savedChip', { count: impact.data.portions_saved })}
              />
            </View>
          )}
        </FloatingSummaryCard>

        <View style={styles.search}>
          <SearchField
            value={query}
            onChangeText={setQuery}
            onClear={() => {
              setQuery('');
              setDebounced('');
            }}
            testID="home-search"
          />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chips}
            accessibilityLabel={t('search.filterLabel')}
          >
            <Chip
              label={t('search.favorites')}
              icon="heart"
              role="checkbox"
              selected={favoritesOnly}
              onPress={() => setFavoritesOnly((v) => !v)}
              testID="filter-favorites"
            />
            {(categories.data ?? []).map((c) => (
              <Chip
                key={c.id}
                label={categoryLabel(t, c)}
                role="checkbox"
                selected={categoryId === c.id}
                onPress={() => setCategoryId((current) => (current === c.id ? null : c.id))}
                testID={`filter-category-${c.slug ?? c.id}`}
              />
            ))}
          </ScrollView>
        </View>

        {/* Search vs offers: the swapped-in content fades in rather than popping. */}
        <FadeSwap swapKey={searching} style={styles.swap}>
          {searching ? null : (
            <>
              <View style={styles.sectionHead}>
                <AppText variant="titleMd" role="heading" aria-level={2} style={styles.flex}>
                  {t('student.availableTitle')}
                </AppText>
                {
                  <PressableScale
                    onPress={() => setFilter('all')}
                    accessibilityRole="button"
                    accessibilityLabel={t('student.seeAll')}
                  >
                    <AppText variant="labelMd" color="primaryText">
                      {t('student.seeAll')}
                    </AppText>
                  </PressableScale>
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
                  selected={filter === 'all'}
                  onPress={() => setFilter('all')}
                  testID="filter-all"
                />
                <Chip
                  label={t('student.filterEndingSoon')}
                  icon="timer"
                  tone="urgency"
                  role="radio"
                  selected={filter === 'soon'}
                  onPress={() => setFilter('soon')}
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
                    <View
                      key={index}
                      style={[styles.cell, cardWidth ? { width: cardWidth } : null]}
                    >
                      <SkeletonCard />
                    </View>
                  ))
                ) : listings.isError ? (
                  <View style={styles.full}>
                    <ErrorState
                      message={rpcErrorText(t, listings.error)}
                      onRetry={() => listings.refetch()}
                    />
                  </View>
                ) : shown.length === 0 ? (
                  <View style={styles.full}>
                    <EmptyState
                      icon="utensils"
                      title={t('student.homeEmptyTitle')}
                      message={t('student.homeEmptyMessage')}
                      action={{ label: t('common.refresh'), onPress: () => listings.refetch() }}
                    />
                  </View>
                ) : (
                  shown.map((listing, index) => (
                    <FadeRise
                      key={listing.id}
                      index={index}
                      style={[styles.cell, cardWidth ? { width: cardWidth } : null]}
                    >
                      <ListingCard listing={listing} />
                    </FadeRise>
                  ))
                )}
              </View>
            </>
          )}

          <View style={styles.sectionHead}>
            <AppText variant="titleMd" role="heading" aria-level={2} style={styles.flex}>
              {searching ? t('search.resultsTitle') : t('search.allCanteensTitle')}
            </AppText>
          </View>
          {results.isPending ? (
            <Card padding="md">
              <View style={styles.skeletons}>
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} height={theme.layout.iconTileLg} />
                ))}
              </View>
            </Card>
          ) : results.isError ? (
            <ErrorState
              message={rpcErrorText(t, results.error)}
              onRetry={() => results.refetch()}
            />
          ) : canteenRows.length === 0 ? (
            <EmptyState
              icon="search-x"
              title={searching ? t('search.emptyTitle') : t('search.noCanteens')}
              action={
                searching
                  ? { label: t('search.clearSearch'), onPress: clearSearch, testID: 'search-clear' }
                  : undefined
              }
            />
          ) : (
            <Card padding="none" testID="canteen-results">
              {canteenRows.map((c, index) => (
                <CanteenResultRow
                  key={c.id}
                  canteen={c}
                  divider={index < canteenRows.length - 1}
                  onPress={() =>
                    router.push({ pathname: '/student/canteen/[id]', params: { id: c.id } })
                  }
                />
              ))}
            </Card>
          )}
        </FadeSwap>
        {results.hasNextPage ? (
          <Button
            label={t('search.loadMore')}
            variant="secondary"
            loading={results.isFetchingNextPage}
            onPress={loadMoreCanteens}
          />
        ) : null}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  flex: { flex: 1 },
  body: { paddingHorizontal: t.layout.gutter, paddingBottom: t.spacing.xl, gap: t.spacing.lg },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.xs },
  summary: { marginTop: -(t.spacing.xl + t.spacing.md), gap: t.spacing.sm },
  summaryWide: { marginTop: 0 },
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
  search: { gap: t.spacing.md },
  swap: { gap: t.spacing.lg },
  skeletons: { gap: t.spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: t.spacing.lg },
  cell: { width: '100%' },
  full: { width: '100%' },
}));
