import { useTranslation } from 'react-i18next';

import { AppTabs } from '@/components/AppTabs';

export default function StudentTabsLayout() {
  const { t } = useTranslation();
  return (
    <AppTabs
      tabs={[
        { name: 'index', title: t('nav.home'), icon: 'house' },
        { name: 'orders', title: t('nav.orders'), icon: 'ticket' },
        { name: 'impact', title: t('nav.impact'), icon: 'leaf' },
        { name: 'settings', title: t('nav.account'), icon: 'user' },
      ]}
    />
  );
}
