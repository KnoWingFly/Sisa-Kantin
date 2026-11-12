import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type LayoutChangeEvent } from 'react-native';
import { router } from 'expo-router';

import {
  AppText,
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  FadeRise,
  FadeSwap,
  Icon,
  ResponsiveGrid,
  Screen,
  SkeletonCard,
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
import { displayCanteenName, sortCanteens } from '@/features/canteens/display';
import { SearchField } from '@/features/canteens/SearchField';
import { useSession } from '@/features/auth/SessionProvider';
import { fetchMyImpact, fetchMyWeeklyImpact, impactKeys } from '@/features/impact/api';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { fetchActiveListings, listingKeys, type Listing } from './api';
import { FeaturedListingCard } from './FeaturedListingCard';
import { ListingCard } from './ListingCard';
import { StudentHomeHero } from './StudentHomeHero';
import { useListingRealtime } from './useListingRealtime';

/** Columns for the offer grid at a given content width (phone 1, tablet 2, desktop 3). */
export function gridColumns(width: number, minCardWidth: number, gap = 0): number {
  if (width <= 0) return 1;
  return Math.max(1, Math.min(3, Math.floor((width + gap) / (minCardWidth + gap))));
}

/** Canteens with an active offer, alphabetical, for the offer filter chips. */
export function canteenOptions(listings: Listing[]): { id: string; name: string }[] {
  const byId = new Map<string, string>();
  for (const listing of listings) {
    if (listing.canteen_id && listing.canteen_name)
      byId.set(listing.canteen_id, listing.canteen_name);
  }
  return [...byId]
    .map(([id, name]) => ({ id, name: displayCanteenName(name) }))
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

/** Wait this long after the last keystroke before searching. */
const SEARCH_DEBOUNCE_MS = 300;

export function StudentHomeScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { breakpoint } = useBreakpoint();
  const desktop = breakpoint === 'desktop';
  const phone = breakpoint === 'phone';
  const { profile } = useSession();
  // Canteen search (Beranda stays mounted under pushed screens, so these survive going back).
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [canteenId, setCanteenId] = useState<string | null>(null);
  const [gridWidth, setGridWidth] = useState(0);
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
  const canteenRows = sortCanteens(results.data?.pages.flat() ?? []);
  const allWithoutOffers =
    canteenRows.length > 0 &&
    !results.hasNextPage &&
    canteenRows.every((canteen) => canteen.openCount === 0);
  const loadMoreCanteens = () => {
    if (results.hasNextPage && !results.isFetchingNextPage) void results.fetchNextPage();
  };

  const impact = useQuery({ queryKey: impactKeys.mine, queryFn: fetchMyImpact });
  const weekly = useQuery({ queryKey: impactKeys.weekly, queryFn: fetchMyWeeklyImpact });
  const listings = useQuery({
    queryKey: listingKeys.active(null),
    queryFn: () => fetchActiveListings(null),
    // Countdowns tick locally; refetch now and then to drop overdue listings.
    refetchInterval: 60_000,
  });

  const canteens = canteenOptions(listings.data ?? []);
  const shown = (listings.data ?? [])
    .filter((l) => canteenId === null || l.canteen_id === canteenId)
    .sort((a, b) => Number(a.quantity_available === 0) - Number(b.quantity_available === 0));
  // The soonest-ending available offer becomes the featured card; the rest stay in the grid.
  const featured =
    !searching && shown.length > 0 && (shown[0]?.quantity_available ?? 0) > 0 ? shown[0] : null;
  const gridListings = featured ? shown.slice(1) : shown;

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
        void weekly.refetch();
        void results.refetch();
      }}
      onEndReached={loadMoreCanteens}
    >
      <StudentHomeHero
        firstName={firstName}
        activeOffers={
          listings.data?.filter((listing) => listing.quantity_available > 0).length ?? 0
        }
        impact={impact.data}
        impactPending={impact.isPending}
        impactFailed={impact.isError}
        weekly={weekly.data}
      >
        <SearchField
          value={query}
          onChangeText={setQuery}
          onClear={() => {
            setQuery('');
            setDebounced('');
          }}
          fullWidth={desktop}
          testID="home-search"
        />
      </StudentHomeHero>

      <View style={[styles.body, phone ? styles.bodyPhone : null]}>
        <View style={styles.chipScrollWrap}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={[styles.chipScroll, phone ? styles.chipScrollPhone : null]}
            contentContainerStyle={[styles.groupChips, phone ? styles.groupChipsPhone : null]}
            accessibilityLabel={t('search.filterLabel')}
          >
            <View style={styles.chipGroup}>
              <AppText variant="labelSm" color="text">
                {t('search.favoritesTitle')}
              </AppText>
              <Chip
                label={t('search.favorites')}
                icon="heart"
                role="button"
                selected={favoritesOnly}
                onPress={() => setFavoritesOnly((v) => !v)}
                testID="filter-favorites"
              />
            </View>
            {(categories.data ?? []).length > 0 ? (
              <View style={styles.chipGroup}>
                <AppText variant="labelSm" color="text">
                  {t('search.categoriesTitle')}
                </AppText>
                <View style={styles.chipRow}>
                  {(categories.data ?? []).map((c) => (
                    <Chip
                      key={c.id}
                      label={categoryLabel(t, c)}
                      role="button"
                      selected={categoryId === c.id}
                      onPress={() => setCategoryId((current) => (current === c.id ? null : c.id))}
                      testID={`filter-category-${c.slug ?? c.id}`}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
          {/* Right-edge fade: the chip row continues past the visible area. */}
          <LinearGradient
            pointerEvents="none"
            colors={[theme.colors.fadeEdge, theme.colors.bg]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={styles.chipFade}
            aria-hidden
          />
        </View>

        {/* Search vs offers: the swapped-in content fades in rather than popping. */}
        <FadeSwap swapKey={searching} style={styles.swap}>
          {searching || (!listings.isPending && !listings.isError && shown.length === 0) ? null : (
            <>
              <View style={styles.sectionHead}>
                <AppText variant="titleMd" role="heading" aria-level={2} style={styles.flex}>
                  {t('student.availableTitle')}
                </AppText>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={[styles.chipScroll, phone ? styles.chipScrollPhone : null]}
                contentContainerStyle={[styles.chips, phone ? styles.chipsPhone : null]}
                accessibilityLabel={t('listings.filterLabel')}
              >
                <Chip
                  label={t('listings.filterAllShort')}
                  role="button"
                  selected={canteenId === null}
                  onPress={() => setCanteenId(null)}
                  testID="filter-all"
                />
                {canteens.map((canteen) => (
                  <Chip
                    key={canteen.id}
                    label={canteen.name}
                    role="button"
                    selected={canteenId === canteen.id}
                    onPress={() =>
                      setCanteenId((current) => (current === canteen.id ? null : canteen.id))
                    }
                    testID={`filter-canteen-${canteen.id}`}
                  />
                ))}
              </ScrollView>

              {featured ? <FeaturedListingCard listing={featured} /> : null}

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
                  gridListings.map((listing, index) => (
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
            <>
              {allWithoutOffers ? (
                <Card tone="soft" testID="canteens-no-offers">
                  <View style={styles.noticeRow}>
                    <View style={styles.noticeIcon}>
                      <Icon name="bell-ring" size="lg" color="primaryText" />
                    </View>
                    <View style={styles.noticeText}>
                      <AppText variant="titleMd" role="heading" aria-level={3}>
                        {t('search.noOffersTitle')}
                      </AppText>
                      <AppText variant="labelSm" color="textMuted">
                        {t('search.noOffersMessage')}
                      </AppText>
                    </View>
                  </View>
                </Card>
              ) : null}
              {phone ? (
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
              ) : (
                <ResponsiveGrid minItemWidth={320} maxColumns={3} gap="lg" testID="canteen-results">
                  {canteenRows.map((c) => (
                    <CanteenResultRow
                      key={c.id}
                      canteen={c}
                      variant="card"
                      onPress={() =>
                        router.push({ pathname: '/student/canteen/[id]', params: { id: c.id } })
                      }
                    />
                  ))}
                </ResponsiveGrid>
              )}
            </>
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
  // Phones: one 16px rhythm for the hero, the chips and the canteen list.
  bodyPhone: { paddingHorizontal: t.spacing.lg },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
  chipScrollWrap: { position: 'relative' },
  chipScroll: { marginHorizontal: -t.layout.gutter, flexGrow: 0 },
  chipScrollPhone: { marginHorizontal: -t.spacing.lg },
  chipFade: { position: 'absolute', top: 0, right: 0, bottom: 0, width: t.spacing.xxl },
  chips: {
    gap: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    paddingHorizontal: t.layout.gutter,
  },
  chipsPhone: { paddingHorizontal: t.spacing.lg, paddingRight: t.spacing.xxxl },
  // Favorit and jenis makanan are two labelled groups in one carousel.
  groupChips: {
    alignItems: 'flex-start',
    gap: t.spacing.lg,
    paddingVertical: t.spacing.xs,
    paddingHorizontal: t.layout.gutter,
  },
  groupChipsPhone: { paddingHorizontal: t.spacing.lg, paddingRight: t.spacing.xxxl },
  chipGroup: { gap: t.spacing.sm },
  chipRow: { flexDirection: 'row', gap: t.spacing.sm },
  swap: { gap: t.spacing.lg },
  skeletons: { gap: t.spacing.md },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: t.spacing.lg },
  cell: { width: '100%' },
  full: { width: '100%' },
  noticeRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md },
  noticeIcon: {
    width: t.layout.iconTileLg,
    height: t.layout.iconTileLg,
    borderRadius: t.radius.thumb,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: t.colors.surface,
  },
  noticeText: { flex: 1, minWidth: 0, gap: t.spacing.xs },
}));
