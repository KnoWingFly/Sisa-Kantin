import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { EmptyState, ErrorState, Loading, Screen, Title } from '@/components';
import { fetchActiveListings, fetchCanteens, listingKeys } from '@/features/listings/api';
import { CanteenFilter } from '@/features/listings/CanteenFilter';
import { ListingCard } from '@/features/listings/ListingCard';
import { useListingRealtime } from '@/features/listings/useListingRealtime';
import { rpcErrorText } from '@/lib/rpcErrors';

export default function StudentHome() {
  const { t } = useTranslation();
  const [canteenId, setCanteenId] = useState<string | null>(null);
  useListingRealtime();

  const canteens = useQuery({ queryKey: ['canteens'], queryFn: fetchCanteens });
  const listings = useQuery({
    queryKey: listingKeys.active(canteenId),
    queryFn: () => fetchActiveListings(canteenId),
    // Countdowns tick locally; refetch now and then to drop overdue listings.
    refetchInterval: 60_000,
  });

  return (
    <Screen>
      <Title>{t('student.homeTitle')}</Title>
      {canteens.data && canteens.data.length > 1 ? (
        <CanteenFilter canteens={canteens.data} selected={canteenId} onSelect={setCanteenId} />
      ) : null}
      {listings.isPending ? (
        <Loading />
      ) : listings.isError ? (
        <ErrorState
          message={rpcErrorText(t, listings.error)}
          onRetry={() => void listings.refetch()}
        />
      ) : listings.data.length === 0 ? (
        <EmptyState title={t('student.homeEmptyTitle')} message={t('student.homeEmptyMessage')} />
      ) : (
        listings.data.map((listing) => <ListingCard key={listing.id} listing={listing} />)
      )}
    </Screen>
  );
}
