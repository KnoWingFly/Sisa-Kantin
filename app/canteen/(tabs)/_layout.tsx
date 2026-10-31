import { useTranslation } from 'react-i18next';

import { AppTabs } from '@/components/AppTabs';

export default function CanteenTabsLayout() {
  const { t } = useTranslation();
  return (
    <AppTabs
      tabs={[
        { name: 'index', title: t('nav.home'), icon: 'house' },
        { name: 'log', title: t('nav.dailyLog'), icon: 'clipboard-list' },
        { name: 'offers', title: t('nav.offers'), icon: 'tag' },
        { name: 'confirm', title: t('nav.confirm'), icon: 'hash' },
        { name: 'menu', title: t('nav.menu'), icon: 'utensils' },
        { name: 'settings', title: t('nav.account'), icon: 'user' },
      ]}
    />
  );
}
