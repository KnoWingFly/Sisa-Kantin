import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

/** Tabs for the main student screens; detail screens are pushed on top of them. */
export default function StudentLayout() {
  const { t } = useTranslation();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="listing/[id]" options={{ title: t('listings.detailTitle') }} />
    </Stack>
  );
}
