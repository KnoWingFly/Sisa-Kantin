import { useTranslation } from 'react-i18next';

import { EmptyState, Screen, Title } from '@/components';

// Orders, listing stock and today's summary arrive in Phase 3.
export default function CanteenDashboard() {
  const { t } = useTranslation();
  return (
    <Screen>
      <Title>{t('canteen.dashboardTitle')}</Title>
      <EmptyState
        title={t('canteen.dashboardEmptyTitle')}
        message={t('canteen.dashboardEmptyMessage')}
      />
    </Screen>
  );
}
