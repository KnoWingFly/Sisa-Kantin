import { FreshOnFocus } from '@/components/FreshOnFocus';
import { PredictionsScreen } from '@/features/canteen/PredictionsScreen';

export default function Route() {
  return (
    <FreshOnFocus>
      <PredictionsScreen />
    </FreshOnFocus>
  );
}
