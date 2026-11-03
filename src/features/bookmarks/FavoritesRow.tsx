import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { SettingsRow } from '@/features/settings/SettingsRow';

import { bookmarkKeys, fetchFavoriteMenus } from './api';

/** Akun row "Favorit" with the number of visible bookmarked menus (students only). */
export function FavoritesRow() {
  const { t } = useTranslation();
  const favorites = useQuery({ queryKey: bookmarkKeys.favorites, queryFn: fetchFavoriteMenus });
  return (
    <SettingsRow
      icon="heart"
      label={t('bookmarks.title')}
      value={favorites.data ? t('bookmarks.count', { count: favorites.data.length }) : undefined}
      onPress={() => router.push('/student/favorites')}
      testID="row-favorites"
    />
  );
}
