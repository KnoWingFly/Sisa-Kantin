import { Stack } from 'expo-router';

import { RoleShell } from '@/components';

/**
 * Student area root (guarded by name in the root layout, so it stays a layout). The tab group holds
 * the bottom-bar screens; the listing detail is a stack screen without the bar.
 */
export default function StudentLayout() {
  return (
    <RoleShell role="student">
      <Stack screenOptions={{ headerShown: false }} />
    </RoleShell>
  );
}
