import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { rpcErrorText } from '@/lib/rpcErrors';

import { bookmarkKeys, fetchBookmarkIds, toggleBookmark } from './api';

/**
 * The signed-in student's bookmarks for a screen: whether a menu is bookmarked, an optimistic
 * toggle (rolled back on error) and the translated error for the screen's toast.
 */
export function useBookmarks() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const ids = useQuery({ queryKey: bookmarkKeys.ids, queryFn: fetchBookmarkIds });

  const mutation = useMutation({
    mutationFn: toggleBookmark,
    onMutate: async (menuItemId: string) => {
      await queryClient.cancelQueries({ queryKey: bookmarkKeys.ids });
      const previous = queryClient.getQueryData<string[]>(bookmarkKeys.ids);
      queryClient.setQueryData<string[]>(bookmarkKeys.ids, (current = []) =>
        current.includes(menuItemId)
          ? current.filter((id) => id !== menuItemId)
          : [...current, menuItemId],
      );
      return { previous };
    },
    onError: (err, _menuItemId, context) => {
      queryClient.setQueryData(bookmarkKeys.ids, context?.previous);
      setError(rpcErrorText(t, err));
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: bookmarkKeys.all });
      // The Favorit filter on Beranda depends on bookmarks too.
      void queryClient.invalidateQueries({ queryKey: ['canteens', 'search'] });
    },
  });

  const set = new Set(ids.data ?? []);

  return {
    isBookmarked: (menuItemId: string) => set.has(menuItemId),
    toggle: (menuItemId: string) => mutation.mutate(menuItemId),
    error,
    clearError: () => setError(null),
  };
}
