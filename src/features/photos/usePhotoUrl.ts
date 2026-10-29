import { useQuery } from '@tanstack/react-query';

import { fetchPhotoUrl } from '@/features/listings/api';

/** Signed URLs live 600 s; refresh well before they expire. */
const PHOTO_URL_STALE_MS = 5 * 60_000;

/**
 * Cached signed URL for a private photo. `refresh` forces a new URL, e.g. after an image
 * error caused by an expired link.
 */
export function usePhotoUrl(path: string | null | undefined) {
  const query = useQuery({
    queryKey: ['listing-photo', path ?? null],
    queryFn: () => fetchPhotoUrl(path as string),
    enabled: Boolean(path),
    staleTime: PHOTO_URL_STALE_MS,
    refetchInterval: PHOTO_URL_STALE_MS,
  });
  return {
    url: query.data ?? null,
    loading: Boolean(path) && query.isPending,
    refresh: () => void query.refetch(),
  };
}
