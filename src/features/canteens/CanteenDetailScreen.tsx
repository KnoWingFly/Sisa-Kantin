import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { z } from 'zod';

import {
  Button,
  Card,
  Chip,
  EmptyState,
  ErrorState,
  ResponsiveGrid,
  Screen,
  SegmentedControl,
  Skeleton,
  SkeletonCard,
  Toast,
} from '@/components';
import { SimulatedBadge } from '@/components/SimulatedBadge';
import { MenuRow } from '@/features/bookmarks/MenuRow';
import { useBookmarks } from '@/features/bookmarks/useBookmarks';
import { categoryLabel } from '@/features/canteen/CategoryPicker';
import { fetchActiveListings, listingKeys } from '@/features/listings/api';
import { ListingCard } from '@/features/listings/ListingCard';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { rpcErrorText } from '@/lib/rpcErrors';
import { useBreakpoint } from '@/lib/useBreakpoint';
import { makeStyles, useTheme } from '@/theme';

import {
  fetchCanteen,
  fetchCanteenCategories,
  fetchCanteenMenu,
  MENU_PAGE,
  studentCanteenKeys,
  type CanteenMenuItem,
} from './api';
import { MenuDetailSheet } from './MenuDetailSheet';

type View_ = 'offers' | 'menu';

function openListing(id: string) {
  router.push({ pathname: '/student/listing/[id]', params: { id } });
}

/** Student canteen detail: its open penawaran (default) or every menu with bookmarks. */
export function CanteenDetailScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const { breakpoint } = useBreakpoint();
  const params = useLocalSearchParams<{ id: string; tab?: string }>();
  const parsedId = z.uuid().safeParse(params.id);
  const canteenId = parsedId.success ? parsedId.data : '';
  const [view, setView] = useState<View_>(params.tab === 'menu' ? 'menu' : 'offers');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [sheetItem, setSheetItem] = useState<CanteenMenuItem | null>(null);
  const bookmarks = useBookmarks();

  const canteen = useQuery({
    queryKey: studentCanteenKeys.detail(canteenId),
    queryFn: () => fetchCanteen(canteenId),
    enabled: canteenId !== '',
  });
  const found = canteen.isSuccess && canteen.data !== null;
  const listings = useQuery({
    queryKey: listingKeys.active(canteenId),
    queryFn: () => fetchActiveListings(canteenId),
    enabled: found && view === 'offers',
    refetchInterval: 60_000,
  });
  const categories = useQuery({
    queryKey: studentCanteenKeys.categories(canteenId),
    queryFn: () => fetchCanteenCategories(canteenId),
    enabled: found && view === 'menu',
  });
  const menu = useInfiniteQuery({
    queryKey: studentCanteenKeys.menu(canteenId, categoryId),
    queryFn: ({ pageParam }) => fetchCanteenMenu(canteenId, categoryId, pageParam),
    initialPageParam: 0,
    getNextPageParam: (last, pages) =>
      last.length < MENU_PAGE ? undefined : pages.length * MENU_PAGE,
    enabled: found && view === 'menu',
  });

  const header = (
    <StudentPageHeader
      title={canteen.data?.name ?? t('canteenDetail.title')}
      subtitle={canteen.data?.location || undefined}
      back
    >
      {found ? (
        <SegmentedControl<View_>
          label={t('canteenDetail.viewLabel')}
          tone={breakpoint === 'phone' ? 'hero' : 'default'}
          value={view}
          onChange={setView}
          options={[
            { value: 'offers', label: t('canteenDetail.tabOffers'), testID: 'tab-offers' },
            { value: 'menu', label: t('canteenDetail.tabMenu'), testID: 'tab-menu' },
          ]}
        />
      ) : null}
    </StudentPageHeader>
  );

  if (canteenId === '' || (canteen.isSuccess && canteen.data === null)) {
    return (
      <Screen padded={false} safeTop={false}>
        {header}
        <View style={styles.body}>
          <EmptyState icon="search-x" title={t('canteenDetail.notFound')} />
        </View>
      </Screen>
    );
  }

  const items = menu.data?.pages.flat() ?? [];
  const canteenName = canteen.data?.name ?? '';

  let content: React.ReactNode;
  if (canteen.isPending) {
    content = <SkeletonCard />;
  } else if (canteen.isError) {
    content = (
      <ErrorState message={rpcErrorText(t, canteen.error)} onRetry={() => canteen.refetch()} />
    );
  } else if (view === 'offers') {
    content = listings.isPending ? (
      <ResponsiveGrid minItemWidth={theme.layout.listingCardMin} maxColumns={3} gap="lg">
        <SkeletonCard />
        <SkeletonCard />
      </ResponsiveGrid>
    ) : listings.isError ? (
      <ErrorState
        message={rpcErrorText(t, listings.error)}
        onRetry={() => listings.refetch()}
      />
    ) : listings.data.length === 0 ? (
      <EmptyState
        icon="utensils"
        title={t('canteenDetail.offersEmptyTitle')}
        message={t('canteenDetail.offersEmptyMessage')}
        action={{ label: t('canteenDetail.tabMenu'), onPress: () => setView('menu') }}
      />
    ) : (
      <ResponsiveGrid minItemWidth={theme.layout.listingCardMin} maxColumns={3} gap="lg">
        {listings.data.map((listing) => (
          <ListingCard key={listing.id} listing={listing} />
        ))}
      </ResponsiveGrid>
    );
  } else {
    content = (
      <View style={styles.menu}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipScroll}
          contentContainerStyle={styles.chips}
          accessibilityRole="radiogroup"
          accessibilityLabel={t('canteenDetail.categoryLabel')}
        >
          <Chip
            label={t('canteenDetail.categoryAll')}
            role="radio"
            selected={categoryId === null}
            onPress={() => setCategoryId(null)}
          />
          {(categories.data ?? []).map((c) => (
            <Chip
              key={c.id}
              label={categoryLabel(t, c)}
              role="radio"
              selected={categoryId === c.id}
              onPress={() => setCategoryId(c.id)}
            />
          ))}
        </ScrollView>

        {menu.isPending ? (
          <Card padding="md">
            <View style={styles.skeletons}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} height={theme.layout.thumbSize} />
              ))}
            </View>
          </Card>
        ) : menu.isError ? (
          <ErrorState message={rpcErrorText(t, menu.error)} onRetry={() => menu.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon="utensils"
            title={
              categoryId ? t('canteenDetail.menuEmptyCategory') : t('canteenDetail.menuEmptyTitle')
            }
          />
        ) : (
          <ResponsiveGrid minItemWidth={theme.layout.gridCellMin} maxColumns={2} gap="md">
            {items.map((item) => (
              <MenuRow
                key={item.id}
                name={item.name}
                category={categoryLabel(t, item.category)}
                photoPath={item.photoPath}
                normalPrice={item.normalPrice}
                description={item.description}
                offer={item.offer}
                bookmarked={bookmarks.isBookmarked(item.id)}
                onToggleBookmark={() => bookmarks.toggle(item.id)}
                onPress={() => {
                  if (item.offer) openListing(item.offer.listingId);
                  else setSheetItem(item);
                }}
                testID={`menu-${item.id}`}
              />
            ))}
          </ResponsiveGrid>
        )}
        {menu.hasNextPage ? (
          <Button
            label={t('canteenDetail.loadMore')}
            variant="secondary"
            loading={menu.isFetchingNextPage}
            onPress={() => void menu.fetchNextPage()}
          />
        ) : null}
      </View>
    );
  }

  return (
    <Screen
      padded={false}
      safeTop={false}
      refreshing={listings.isRefetching || menu.isRefetching}
      onRefresh={() => {
        void canteen.refetch();
        if (view === 'offers') void listings.refetch();
        else void menu.refetch();
      }}
    >
      {header}
      <View style={styles.body}>
        {bookmarks.error ? (
          <Toast message={bookmarks.error} tone="danger" onHide={bookmarks.clearError} />
        ) : null}
        {canteen.data?.isSimulated ? <SimulatedBadge /> : null}
        {content}
      </View>
      <MenuDetailSheet
        item={sheetItem}
        categoryLabel={sheetItem ? categoryLabel(t, sheetItem.category) : ''}
        canteenName={canteenName}
        bookmarked={sheetItem ? bookmarks.isBookmarked(sheetItem.id) : false}
        onToggleBookmark={() => {
          if (sheetItem) bookmarks.toggle(sheetItem.id);
        }}
        onClose={() => setSheetItem(null)}
      />
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.xl,
    gap: t.spacing.lg,
  },
  menu: { gap: t.spacing.lg },
  chipScroll: { marginHorizontal: -t.layout.gutter, flexGrow: 0 },
  chips: {
    gap: t.spacing.sm,
    paddingVertical: t.spacing.xs,
    paddingHorizontal: t.layout.gutter,
  },
  skeletons: { gap: t.spacing.md },
}));
