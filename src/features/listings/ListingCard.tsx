import { router } from 'expo-router';

import { ListingCard as ListingCardView } from '@/components';

import type { Listing } from './api';

/** Data wrapper: maps a listing row onto the presentational card and opens the detail screen. */
export function ListingCard({ listing }: { listing: Listing }) {
  return (
    <ListingCardView
      title={listing.title}
      canteenName={listing.canteen_name}
      location={listing.canteen_location}
      photoPath={listing.photo_path}
      category={listing.category}
      normalPrice={listing.normal_price}
      discountPrice={listing.discount_price}
      deadline={listing.pickup_deadline}
      consumeBy={listing.consume_by ?? undefined}
      available={listing.quantity_available}
      total={listing.quantity_total}
      onPress={() => router.push({ pathname: '/student/listing/[id]', params: { id: listing.id } })}
      testID={`listing-${listing.id}`}
      stockTestID={`listing-stock-${listing.id}`}
    />
  );
}
