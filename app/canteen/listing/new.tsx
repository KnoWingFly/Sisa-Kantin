import { FreshOnFocus } from '@/components/FreshOnFocus';
import { CreateListingScreen } from '@/features/canteen/CreateListingScreen';

export default function Route() {
  return (
    <FreshOnFocus>
      <CreateListingScreen />
    </FreshOnFocus>
  );
}
