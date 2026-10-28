import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

/** Canteen tabs, with the create-listing form pushed on top of them. */
export default function CanteenLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="listing/new" options={{ title: t('createListing.title') }} />
      <Stack.Screen name="predictions" options={{ title: t('predictions.title') }} />
    </Stack>
  );
}
