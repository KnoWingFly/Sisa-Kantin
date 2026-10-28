import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { Button, EmptyState, Screen } from '@/components';

export default function NotFound() {
  const { t } = useTranslation();
  return (
    <Screen>
      <EmptyState title={t('notFound.title')} />
      <Button label={t('notFound.goHome')} onPress={() => router.replace('/')} />
    </Screen>
  );
}
