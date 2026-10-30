import { FreshOnFocus } from '@/components/FreshOnFocus';
import { ListingDetailScreen } from '@/features/listings/ListingDetailScreen';

export default function ListingDetailRoute() {
  return (
    <FreshOnFocus>
      <ListingDetailScreen />
    </FreshOnFocus>
  );
}
