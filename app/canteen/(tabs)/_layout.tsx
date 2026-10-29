import { useTranslation } from 'react-i18next';

import { RoleTabs } from '@/components/RoleTabs';

export default function CanteenTabsLayout() {
  const { t } = useTranslation();
  return (
    <RoleTabs
      tabs={[
        { name: 'index', title: t('nav.dashboard'), icon: 'layout-grid' },
        { name: 'log', title: t('nav.dailyLog'), icon: 'clipboard-list' },
        { name: 'confirm', title: t('nav.confirm'), icon: 'hash' },
        { name: 'menu', title: t('nav.menu'), icon: 'utensils' },
      ]}
      hidden={[
        { name: 'listing/new', title: t('createListing.title'), parent: 'index' },
        { name: 'predictions', title: t('predictions.title'), parent: 'index' },
      ]}
    />
  );
}
