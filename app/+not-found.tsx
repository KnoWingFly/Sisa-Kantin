import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState, Screen } from '@/components';
import { useDocumentTitle } from '@/lib/useDocumentTitle';

export default function NotFound() {
  const { t } = useTranslation();
  useDocumentTitle(t('notFound.title'));
  return (
    <Screen width="auth">
      <EmptyState
        icon="map-pin-off"
        title={t('notFound.title')}
        message={t('notFound.body')}
        action={{ label: t('notFound.goHome'), onPress: () => router.replace('/') }}
      />
    </Screen>
  );
}
