import { useIsFocused, useLocalSearchParams } from 'expo-router';
import type { PropsWithChildren } from 'react';

/**
 * Hidden routes inside the tabs (details and forms) stay mounted between visits, unlike the old
 * stack screens. This renders them only while focused and keys them by their params, so every
 * visit starts fresh (new prefill params, no leftover result or form state) and timers,
 * polling and Realtime stop when the screen is left.
 */
export function FreshOnFocus({ children }: PropsWithChildren) {
  const focused = useIsFocused();
  const params = useLocalSearchParams();
  if (!focused) return null;
  return <Fresh key={JSON.stringify(params)}>{children}</Fresh>;
}

function Fresh({ children }: PropsWithChildren) {
  return <>{children}</>;
}
