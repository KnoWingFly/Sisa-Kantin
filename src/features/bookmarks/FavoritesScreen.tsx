import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, EmptyState, ErrorState, Screen, Skeleton, Toast } from '@/components';
import { categoryLabel } from '@/features/canteen/CategoryPicker';
import { StudentPageHeader } from '@/features/student/StudentPageHeader';
import { rpcErrorText } from '@/lib/rpcErrors';
import { makeStyles, useTheme } from '@/theme';

import { bookmarkKeys, fetchFavoriteMenus } from './api';
import { MenuRow } from './MenuRow';
import { useBookmarks } from './useBookmarks';

/** Favorit (from Akun): bookmarked menus that are still visible, with their offer line. */
export function FavoritesScreen() {
  const { t } = useTranslation();
  const styles = useStyles();
  const theme = useTheme();
  const bookmarks = useBookmarks();
  const favorites = useQuery({ queryKey: bookmarkKeys.favorites, queryFn: fetchFavoriteMenus });

  let content: React.ReactNode;
  if (favorites.isPending) {
    content = (
      <Card padding="md">
        <View style={styles.skeletons}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={theme.layout.thumbSize} />
          ))}
        </View>
      </Card>
    );
  } else if (favorites.isError) {
    content = (
      <ErrorState
        message={rpcErrorText(t, favorites.error)}
        onRetry={() => favorites.refetch()}
      />
    );
  } else if (favorites.data.length === 0) {
    content = (
      <EmptyState
        icon="heart"
        title={t('bookmarks.emptyTitle')}
        message={t('bookmarks.emptyMessage')}
      />
    );
  } else {
    const items = favorites.data;
    content = (
      <View style={styles.list}>
        {items.map((item) => (
          <MenuRow
            key={item.id}
            name={item.name}
            category={categoryLabel(t, item.category)}
            subtitle={item.canteenName}
            photoPath={item.photoPath}
            normalPrice={item.normalPrice}
            description={item.description}
            offer={item.offer}
            bookmarked={bookmarks.isBookmarked(item.id)}
            onToggleBookmark={() => bookmarks.toggle(item.id)}
            onPress={() =>
              router.push({
                pathname: '/student/canteen/[id]',
                params: { id: item.canteenId, tab: 'menu' },
              })
            }
            onOfferPress={() => {
              if (item.offer) {
                router.push({
                  pathname: '/student/listing/[id]',
                  params: { id: item.offer.listingId },
                });
              }
            }}
            testID={`favorite-${item.id}`}
          />
        ))}
      </View>
    );
  }

  return (
    <Screen
      padded={false}
      safeTop={false}
      width="narrow"
      refreshing={favorites.isRefetching}
      onRefresh={() => void favorites.refetch()}
    >
      <StudentPageHeader title={t('bookmarks.title')} width="narrow" back />
      <View style={styles.body}>
        {bookmarks.error ? (
          <Toast message={bookmarks.error} tone="danger" onHide={bookmarks.clearError} />
        ) : null}
        {content}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((t) => ({
  body: {
    width: '100%',
    maxWidth: t.layout.accountMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: t.layout.gutter,
    paddingTop: t.spacing.lg,
    paddingBottom: t.spacing.xl,
    gap: t.spacing.lg,
  },
  skeletons: { gap: t.spacing.md },
  list: { gap: t.spacing.md },
}));
