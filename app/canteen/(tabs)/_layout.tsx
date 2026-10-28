import { useTranslation } from 'react-i18next';

import { RoleTabs } from '@/components/RoleTabs';

export default function CanteenTabsLayout() {
  const { t } = useTranslation();
  return (
    <RoleTabs
      tabs={[
        { name: 'index', title: t('nav.dashboard') },
        { name: 'log', title: t('nav.dailyLog') },
        { name: 'confirm', title: t('nav.confirm') },
        { name: 'menu', title: t('nav.menu') },
      ]}
    />
  );
}
