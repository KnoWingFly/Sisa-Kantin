import { useTranslation } from 'react-i18next';

import { EmptyState, Screen, Title } from '@/components';

// Campus impact figures arrive in Phase 5.
export default function AdminDashboard() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Title>{t('admin.dashboardTitle')}</Title>
      <EmptyState
        title={t('admin.dashboardEmptyTitle')}
        message={t('admin.dashboardEmptyMessage')}
      />
    </Screen>
  );
}
