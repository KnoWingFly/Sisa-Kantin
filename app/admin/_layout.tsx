import { useTranslation } from 'react-i18next';

import { AppTabs } from '@/components/AppTabs';
import { useNotificationsRealtime } from '@/features/notifications/useNotificationsRealtime';

/** Admin: sidebar from 1024px up, bottom bar below (Dasbor, Kantin, Akun). */
export default function AdminLayout() {
  const { t } = useTranslation();
  useNotificationsRealtime();
  return (
    <AppTabs
      mode="admin"
      tabs={[
        { name: 'index', title: t('nav.adminDashboard'), icon: 'layout-dashboard' },
        { name: 'canteens/index', title: t('nav.canteens'), icon: 'store' },
        { name: 'sales', title: t('nav.sales'), icon: 'chart-column' },
        { name: 'settings', title: t('nav.account'), icon: 'user' },
      ]}
      hidden={[
        { name: 'canteens/[id]', title: t('nav.canteens'), parent: 'canteens/index' },
        { name: 'notifications', title: t('notifications.title'), parent: 'index' },
      ]}
    />
  );
}
