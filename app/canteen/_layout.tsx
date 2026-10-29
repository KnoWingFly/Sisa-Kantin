import { Stack } from 'expo-router';

/**
 * Role area root. The root layout guards this route by name (Stack.Protected), so it must stay a
 * layout. Detail and form routes live inside (tabs) as hidden tabs so the navigation stays visible.
 */
export default function CanteenLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
