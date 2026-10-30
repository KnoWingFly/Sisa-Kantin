import { Stack } from 'expo-router';

import { RoleShell } from '@/components';

/**
 * Canteen area root (guarded by name in the root layout, so it stays a layout). The tab group holds
 * the bottom-bar screens; Buat penawaran, Prediksi and the menu forms are stack screens without the bar.
 */
export default function CanteenLayout() {
  return (
    <RoleShell role="canteen">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleShell>
  );
}
