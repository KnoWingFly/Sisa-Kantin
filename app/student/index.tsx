import { useTranslation } from 'react-i18next';

import { EmptyState, Screen, Title } from '@/components';

// Listings, countdown and stock arrive in Phase 2.
export default function StudentHome() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Title>{t('student.homeTitle')}</Title>
      <EmptyState title={t('student.homeEmptyTitle')} message={t('student.homeEmptyMessage')} />
    </Screen>
  );
}
